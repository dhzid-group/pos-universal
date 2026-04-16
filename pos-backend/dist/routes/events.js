"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emitGlobal = exports.emitToCompany = void 0;
const express_1 = require("express");
const index_1 = require("../index");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// Emit event to company room
const emitToCompany = (companyId, event, data) => {
    index_1.io.to(`company-${companyId}`).emit(event, data);
};
exports.emitToCompany = emitToCompany;
// Emit event globally
const emitGlobal = (event, data) => {
    index_1.io.emit(event, data);
};
exports.emitGlobal = emitGlobal;
// Get connected users count
router.get('/connected-users', auth_1.authenticate, auth_1.requireCompanyUser, (req, res) => {
    const rooms = index_1.io.sockets.adapter.rooms;
    const companyRoom = `company-${req.user.company_id}`;
    const sockets = rooms.get(companyRoom);
    res.json({
        success: true,
        connectedUsers: sockets ? sockets.size : 0,
        companyId: req.user.company_id
    });
});
exports.default = router;
