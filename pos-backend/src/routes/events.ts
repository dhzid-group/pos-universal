import { Router, Request, Response } from 'express';
import { io } from '../index';
import pool from '../config/database';
import { AuthRequest, authenticate, requireCompanyUser } from '../middleware/auth';

const router = Router();

// Emit event to company room
export const emitToCompany = (companyId: number, event: string, data: any) => {
  io.to(`company-${companyId}`).emit(event, data);
};

// Emit event globally
export const emitGlobal = (event: string, data: any) => {
  io.emit(event, data);
};

// Get connected users count
router.get('/connected-users', authenticate, requireCompanyUser, (req: AuthRequest, res: Response) => {
  const rooms = io.sockets.adapter.rooms;
  const companyRoom = `company-${req.user!.company_id}`;
  const sockets = rooms.get(companyRoom);
  res.json({
    success: true,
    connectedUsers: sockets ? sockets.size : 0,
    companyId: req.user!.company_id
  });
});

export default router;