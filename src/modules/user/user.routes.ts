import { Hono } from 'hono';
import { authenticate, authorize, validateRequest } from '../../shared/middlewares';
import { UserRole } from '../../shared/enums';
import { userController } from './user.controller';
import {
  updateProfileSchema,
  userIdParamSchema,
  assignRoleSchema,
} from './user.validation';

const app = new Hono();

// ── Authenticated user routes ───────────────────────────
app.get('/me', authenticate, userController.getProfile);
app.patch('/me', authenticate, validateRequest(updateProfileSchema), userController.updateProfile);
app.patch('/me/avatar', authenticate, userController.updateAvatar);

// ── Admin routes ────────────────────────────────────────
app.get(
  '/',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  userController.getAllUsers,
);

app.get(
  '/:userId',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(userIdParamSchema),
  userController.getUserById,
);

app.patch(
  '/:userId/block',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  userController.blockUser,
);

app.patch(
  '/:userId/unblock',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  userController.unblockUser,
);

app.patch(
  '/:userId/role',
  authenticate,
  authorize(UserRole.SUPER_ADMIN),
  validateRequest(assignRoleSchema),
  userController.assignRole,
);

export default app;
