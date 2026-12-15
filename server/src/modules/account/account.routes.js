import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { imageUpload } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import { idParams } from '../../validators/common.js';
import {
  addressSchema,
  changePasswordSchema,
  deletionSchema,
  productParams,
  profileSchema,
  setPasswordSchema,
} from './account.schema.js';
import * as c from './account.controller.js';
import { downloadInvoice, invoiceLimiter } from './account.invoice.js';

/** Everything a logged-in customer can do in "My Dashboard". */
const router = Router();
router.use(authenticate);

router.get('/orders', c.orders);
router.get('/orders/:id/invoice', invoiceLimiter, validate({ params: idParams }), downloadInvoice);

router.patch('/profile', validate(profileSchema), c.updateProfile);
router.post('/avatar', imageUpload, c.updateAvatar); // multipart, field "files"
router.put('/password', validate(changePasswordSchema), c.changePassword);
router.post('/password/set', validate(setPasswordSchema), c.setPassword); // social-login accounts only

router.get('/addresses', c.addresses);
router.post('/addresses', validate(addressSchema), c.createAddress);
router.put('/addresses/:id', validate({ params: idParams, ...addressSchema }), c.updateAddress);
router.post('/addresses/:id/default', validate({ params: idParams }), c.setDefaultAddress);
router.delete('/addresses/:id', validate({ params: idParams }), c.deleteAddress);

router.get('/wishlist', c.wishlist);
router.get('/wishlist/ids', c.wishlistIds); // for the heart icon state on product pages
router.post('/wishlist/:productId', validate({ params: productParams }), c.addToWishlist);
router.delete('/wishlist/:productId', validate({ params: productParams }), c.removeFromWishlist);

router.post('/deletion-request', validate(deletionSchema), c.requestDeletion);

export default router;
