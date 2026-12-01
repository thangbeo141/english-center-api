const express = require('express');
const router = express.Router();
const { askAgent } = require('../controllers/chatController');

// POST /api/chat - Cho phép cả khách (guest) và người dùng đã đăng nhập (student/teacher/admin)
router.post('/', askAgent);

module.exports = router;
