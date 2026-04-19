import { Hono } from 'hono';

import authRoutes from '../modules/auth/auth.routes';
import userRoutes from '../modules/user/user.routes';
import providerRoutes from '../modules/provider/provider.routes';
import providerServiceRoutes from '../modules/provider-service/provider-service.routes';
import customerRoutes from '../modules/customer/customer.routes';
import addressRoutes from '../modules/address/address.routes';
import categoryRoutes from '../modules/category/category.routes';
import serviceTemplateRoutes from '../modules/service-template/service-template.routes';
import bookingRoutes from '../modules/booking/booking.routes';
import cartRoutes from '../modules/cart/cart.routes';
import discoveryRoutes from '../modules/discovery/discovery.routes';
import favoriteRoutes from '../modules/favorite/favorite.routes';
import paymentRoutes from '../modules/payment/payment.routes';
import walletRoutes from '../modules/wallet/wallet.routes';
import voucherRoutes from '../modules/voucher/voucher.routes';
import chatRoutes from '../modules/chat/chat.routes';
import callRoutes from '../modules/call/call.routes';
import notificationRoutes from '../modules/notification/notification.routes';
import adminRoutes from '../modules/admin/admin.routes';
import platformSettingsRoutes from '../modules/platform-settings/platform-settings.routes';

const app = new Hono();

app.route('/auth', authRoutes);
app.route('/users', userRoutes);
app.route('/provider/services', providerServiceRoutes);
app.route('/provider', providerRoutes);
app.route('/customer', customerRoutes);
app.route('/addresses', addressRoutes);
app.route('/categories', categoryRoutes);
app.route('/service-templates', serviceTemplateRoutes);
app.route('/bookings', bookingRoutes);
app.route('/cart', cartRoutes);
app.route('/discovery', discoveryRoutes);
app.route('/favorites', favoriteRoutes);
app.route('/payments', paymentRoutes);
app.route('/wallet', walletRoutes);
app.route('/vouchers', voucherRoutes);
app.route('/chat', chatRoutes);
app.route('/calls', callRoutes);
app.route('/notifications', notificationRoutes);
app.route('/admin', adminRoutes);
app.route('/platform-settings', platformSettingsRoutes);

export default app;
