import { Hono } from 'hono';
import { authenticate, validateRequest } from '../../shared/middlewares';
import { walletController } from './wallet.controller';
import { ledgerQuerySchema } from './wallet.validation';

const app = new Hono();

app.use('*', authenticate);

app.get('/', walletController.getBalance);
app.get('/ledger', validateRequest(ledgerQuerySchema), walletController.getLedger);

export default app;
