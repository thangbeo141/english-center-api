const jwt = require('jsonwebtoken');
const { successResponse, errorResponse } = require('../utils/response');

const ALLOWED_ROLES = new Set(['guest', 'student', 'teacher', 'admin']);

/**
 * Xác định vai trò và userId một cách an toàn từ JWT nếu có đăng nhập;
 * nếu chưa đăng nhập hoặc token không hợp lệ thì mặc định là { userId: null, userRole: 'guest' }.
 */
const resolveUserContext = (req) => {
    const authHeader = req.header('Authorization');
    const token = authHeader && authHeader.split(' ')[1];
    if (!token || !process.env.JWT_SECRET) {
        return { userId: null, userRole: 'guest' };
    }
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded && ALLOWED_ROLES.has(decoded.role)) {
            return {
                userId: Number.isInteger(decoded.id) ? decoded.id : null,
                userRole: decoded.role,
            };
        }
    } catch {
        // Token hết hạn hoặc không hợp lệ -> hạ quyền về guest
    }
    return { userId: null, userRole: 'guest' };
};

const askAgent = async (req, res) => {
    try {
        const rawMessage = req.body?.message;
        if (typeof rawMessage !== 'string' || rawMessage.trim().length === 0) {
            return errorResponse(res, 400, 'Vui lòng nhập nội dung câu hỏi.');
        }

        const message = rawMessage.trim();
        if (message.length > 500) {
            return errorResponse(res, 400, 'Câu hỏi vượt quá giới hạn 500 ký tự.');
        }

        const { userId, userRole } = resolveUserContext(req);
        const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
        const sanitizedHistory = rawHistory
            .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
            .slice(-6)
            .map((item) => ({ role: item.role, content: item.content.slice(0, 1200) }));

        const aiServiceUrl = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
        const internalKey = process.env.AI_INTERNAL_API_KEY || 'nextstep_secret_key_2026';

        const aiResponse = await fetch(`${aiServiceUrl}/api/chat/agent`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Internal-API-Key': internalKey,
            },
            body: JSON.stringify({
                message,
                user_role: userRole,
                user_id: userId,
                history: sanitizedHistory,
            }),
            signal: AbortSignal.timeout(40000),
        });

        const data = await aiResponse.json().catch(() => null);

        if (!aiResponse.ok || !data) {
            const detail = data?.detail || 'Dịch vụ AI tạm thời không phản hồi.';
            return errorResponse(res, aiResponse.status >= 400 ? aiResponse.status : 502, detail);
        }

        return successResponse(res, 200, 'Phản hồi từ Trợ lý AI NextStep', {
            reply: data.ai_response,
            isBlocked: Boolean(data.is_blocked),
            pendingAction: data.pending_action || null,
            toolsUsed: data.tools_used || [],
            userRole: data.user_role || userRole,
            modelUsed: data.model_used || null,
        });
    } catch (error) {
        console.error('Lỗi gọi AI Microservice:', error.message);
        if (error.name === 'TimeoutError' || error.name === 'AbortError') {
            return errorResponse(res, 504, 'Trợ lý AI xử lý quá thời gian, vui lòng thử lại.');
        }
        return errorResponse(res, 503, 'Không thể kết nối tới Trợ lý AI NextStep.');
    }
};

module.exports = { askAgent };
