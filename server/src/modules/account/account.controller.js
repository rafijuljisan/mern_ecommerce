import { asyncHandler } from '../../utils/asyncHandler.js';
import { setRefreshCookie } from '../../utils/tokens.js';
import * as service from './account.service.js';

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

const sessionResponse = (res, { user, accessToken, refreshToken }, message) => {
  setRefreshCookie(res, refreshToken);
  res.json({ success: true, message, data: { user, accessToken } });
};

export const orders = asyncHandler(async (req, res) => ok(res, await service.listOrders(req.user._id)));

export const updateProfile = asyncHandler(async (req, res) => ok(res, { user: await service.updateProfile(req.user._id, req.body) }));

export const updateAvatar = asyncHandler(async (req, res) => ok(res, await service.updateAvatar(req.user._id, req.files?.[0])));

export const changePassword = asyncHandler(async (req, res) =>
  sessionResponse(res, await service.changePassword(req.user._id, req.body), 'Password changed successfully.')
);

export const setPassword = asyncHandler(async (req, res) =>
  sessionResponse(res, await service.setPassword(req.user._id, req.body), 'Password set successfully.')
);

export const addresses = asyncHandler(async (req, res) => ok(res, await service.listAddresses(req.user._id)));
export const createAddress = asyncHandler(async (req, res) => ok(res, await service.createAddress(req.user._id, req.body), 201));
export const updateAddress = asyncHandler(async (req, res) => ok(res, await service.updateAddress(req.user._id, req.params.id, req.body)));
export const setDefaultAddress = asyncHandler(async (req, res) => ok(res, await service.setDefaultAddress(req.user._id, req.params.id)));
export const deleteAddress = asyncHandler(async (req, res) => {
  await service.deleteAddress(req.user._id, req.params.id);
  res.json({ success: true, message: 'Address removed.' });
});

export const wishlist = asyncHandler(async (req, res) => ok(res, await service.listWishlist(req.user._id)));
export const wishlistIds = asyncHandler(async (req, res) => ok(res, await service.wishlistIds(req.user._id)));
export const addToWishlist = asyncHandler(async (req, res) => {
  await service.addToWishlist(req.user._id, req.params.productId);
  res.status(201).json({ success: true, message: 'Added to wishlist.' });
});
export const removeFromWishlist = asyncHandler(async (req, res) => {
  await service.removeFromWishlist(req.user._id, req.params.productId);
  res.json({ success: true, message: 'Removed from wishlist.' });
});

export const requestDeletion = asyncHandler(async (req, res) => {
  await service.requestDeletion(req.user._id, req.body.confirmText);
  res.json({ success: true, message: 'Request submitted. An admin will process it within 48 hours.' });
});