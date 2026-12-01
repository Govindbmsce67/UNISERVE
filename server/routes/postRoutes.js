const express = require('express');
const mongoose = require('mongoose');

const Post = require('../models/Post');
const User = require('../models/User');
const Notification = require('../models/Notification');
const authMiddleware = require('../middleware/authMiddleware');
const { HELP_CATEGORIES } = require('../config/constants');

const router = express.Router();

const formatPost = (post, userId) => ({
  ...post,
  id: post._id.toString(),
  authorId: post.authorId?.toString(),
  votes: (post.voters || []).length,
  voted: (post.voters || []).some((id) => id.toString() === userId),
  accepted: post.accepted ? post.accepted.toString() : null,
  reportsCount: (post.reports || []).length,
  answers: (post.answers || []).map((answer) => ({
    ...answer,
    id: answer._id.toString(),
    authorId: answer.authorId?.toString(),
    votes: (answer.voters || []).length,
    voted: (answer.voters || []).some((id) => id.toString() === userId),
  })),
});

// GET ALL POSTS (supports optional ?category=&q=&sort=)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { category, q } = req.query;
    const filter = {};
    if (category && category !== 'All') filter.category = category;
    if (q?.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { body: regex }];
    }

    const posts = await Post.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    const userId = String(req.user.id);
    const formattedPosts = posts.map((post) => formatPost(post, userId));

    if (req.query.sort === 'top') {
      formattedPosts.sort((a, b) => b.votes - a.votes);
    }

    return res.json(formattedPosts);
  } catch (error) {
    console.error('Fetch posts error:', error);
    return res.status(500).json({ message: 'Failed to fetch UniHelp posts.' });
  }
});

// CREATE A POST
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { title, body, category, suggest } = req.body;

    if (
      !title?.trim() ||
      title.trim().length < 8 ||
      !body?.trim() ||
      body.trim().length < 10 ||
      !HELP_CATEGORIES.includes(category)
    ) {
      return res.status(400).json({
        message: 'Please provide a valid question, details and category.',
      });
    }

    const author = await User.findById(req.user.id).select('name role');
    if (!author) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const post = await Post.create({
      title: title.trim(),
      body: body.trim(),
      category,
      suggest: suggest || null,
      authorId: author._id,
      author: author.name,
      role: author.role,
    });

    return res.status(201).json({
      message: 'Question posted successfully.',
      post: formatPost(post.toObject(), String(req.user.id)),
    });
  } catch (error) {
    console.error('Create post error:', error);
    return res.status(500).json({ message: 'Failed to create question.' });
  }
});

// UPVOTE OR REMOVE UPVOTE FROM A POST
router.patch('/:id/vote', authMiddleware, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post ID.' });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    const userId = String(req.user.id);
    const alreadyVoted = post.voters.some((id) => id.toString() === userId);

    if (alreadyVoted) {
      post.voters.pull(req.user.id);
    } else {
      post.voters.addToSet(req.user.id);
    }

    await post.save();

    return res.json({
      votes: post.voters.length,
      voted: !alreadyVoted,
    });
  } catch (error) {
    console.error('Vote post error:', error);
    return res.status(500).json({ message: 'Failed to vote on post.' });
  }
});

// ADD AN ANSWER
router.post('/:id/answers', authMiddleware, async (req, res) => {
  try {
    const { text } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post ID.' });
    }

    if (!text?.trim() || text.trim().length < 3) {
      return res.status(400).json({ message: 'Write an answer of at least 3 characters.' });
    }

    const author = await User.findById(req.user.id).select('name role');
    if (!author) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    post.answers.push({
      authorId: author._id,
      author: author.name,
      role: author.role,
      text: text.trim(),
    });

    await post.save();

    const answer = post.answers[post.answers.length - 1];

    // Notify post author if someone else answered
    if (post.authorId.toString() !== String(req.user.id)) {
      await Notification.create({
        userId: post.authorId,
        text: `${author.name} answered your UniHelp question: "${post.title.slice(0, 60)}"`,
        type: 'unihelp',
        link: '/unihelp',
      });
    }

    return res.status(201).json({
      message: 'Answer added successfully.',
      answer: {
        ...answer.toObject(),
        id: answer._id.toString(),
        authorId: answer.authorId.toString(),
        votes: 0,
        voted: false,
      },
    });
  } catch (error) {
    console.error('Add answer error:', error);
    return res.status(500).json({ message: 'Failed to add answer.' });
  }
});

// UPVOTE OR REMOVE UPVOTE FROM AN ANSWER
router.patch('/:id/answers/:answerId/vote', authMiddleware, async (req, res) => {
  try {
    if (
      !mongoose.Types.ObjectId.isValid(req.params.id) ||
      !mongoose.Types.ObjectId.isValid(req.params.answerId)
    ) {
      return res.status(400).json({ message: 'Invalid post or answer ID.' });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    const answer = post.answers.id(req.params.answerId);
    if (!answer) {
      return res.status(404).json({ message: 'Answer not found.' });
    }

    const userId = String(req.user.id);
    const alreadyVoted = answer.voters.some((id) => id.toString() === userId);

    if (alreadyVoted) {
      answer.voters.pull(req.user.id);
    } else {
      answer.voters.addToSet(req.user.id);
    }

    await post.save();

    return res.json({
      votes: answer.voters.length,
      voted: !alreadyVoted,
    });
  } catch (error) {
    console.error('Vote answer error:', error);
    return res.status(500).json({ message: 'Failed to vote on answer.' });
  }
});

// ACCEPT OR UNACCEPT AN ANSWER
router.patch('/:id/answers/:answerId/accept', authMiddleware, async (req, res) => {
  try {
    if (
      !mongoose.Types.ObjectId.isValid(req.params.id) ||
      !mongoose.Types.ObjectId.isValid(req.params.answerId)
    ) {
      return res.status(400).json({ message: 'Invalid post or answer ID.' });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    if (post.authorId.toString() !== String(req.user.id)) {
      return res.status(403).json({
        message: 'Only the question author can accept an answer.',
      });
    }

    const answer = post.answers.id(req.params.answerId);
    if (!answer) {
      return res.status(404).json({ message: 'Answer not found.' });
    }

    const isUnaccepting = post.accepted?.toString() === req.params.answerId;
    post.accepted = isUnaccepting ? null : answer._id;

    await post.save();

    if (!isUnaccepting && answer.authorId.toString() !== String(req.user.id)) {
      await Notification.create({
        userId: answer.authorId,
        text: `Your answer on "${post.title.slice(0, 60)}" was marked as the accepted solution.`,
        type: 'unihelp',
        link: '/unihelp',
      });
    }

    return res.json({
      accepted: post.accepted ? post.accepted.toString() : null,
    });
  } catch (error) {
    console.error('Accept answer error:', error);
    return res.status(500).json({ message: 'Failed to update accepted answer.' });
  }
});

// REPORT A POST TO MODERATORS / ADMINS
router.post('/:id/report', authMiddleware, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post ID.' });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    const userId = String(req.user.id);
    const alreadyReported = (post.reports || []).some((r) => r.userId.toString() === userId);
    if (alreadyReported) {
      return res.json({
        message: 'You have already reported this post.',
        reportsCount: post.reports.length,
      });
    }

    const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
      ? req.body.reason.trim().slice(0, 200)
      : 'Flagged for moderator review';

    post.reports.push({ userId: req.user.id, reason });
    await post.save();

    const admins = await User.find({ role: 'admin', isActive: { $ne: false } }).select('_id');
    if (admins.length) {
      await Notification.insertMany(
        admins.map((admin) => ({
          userId: admin._id,
          text: `UniHelp post "${post.title.slice(0, 50)}" was reported: ${reason}.`,
          type: 'unihelp',
          link: '/admin/reports',
        }))
      );
    }

    return res.status(201).json({
      message: 'Post reported to moderators.',
      reportsCount: post.reports.length,
    });
  } catch (error) {
    console.error('Report post error:', error);
    return res.status(500).json({ message: 'Failed to report post.' });
  }
});

// DELETE A POST (author or admin)
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post ID.' });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    if (post.authorId.toString() !== String(req.user.id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only the author or an admin can delete this question.' });
    }

    await post.deleteOne();
    return res.json({ message: 'Question deleted.' });
  } catch (error) {
    console.error('Delete post error:', error);
    return res.status(500).json({ message: 'Failed to delete question.' });
  }
});

module.exports = router;
