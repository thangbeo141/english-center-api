const express = require('express');
const router = express.Router();
const {
    askAgent,
    getMyMemories,
    clearMyMemories,
    deleteMyMemory,
    warmupServices,
} = require('../controllers/chatController');
const { verifyToken } = require('../middleware/authMiddleware');

// GET /api/chat/warmup - Đánh thức ngầm cả Node.js lẫn Python AI khi khách mới vào trang web
router.get('/warmup', warmupServices);

// POST /api/chat - Cho phép cả khách (guest) và người dùng đã đăng nhập (student/teacher/admin)
router.post('/', askAgent);

// Quản lý Long-term Memory của chính user đang đăng nhập (Privacy-by-Design / GDPR Right to be Forgotten)
router.get('/memory', verifyToken, getMyMemories);
router.delete('/memory', verifyToken, clearMyMemories);
router.delete('/memory/:key', verifyToken, deleteMyMemory);

module.exports = router;
