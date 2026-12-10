import { asyncHandler } from '../../utils/asyncHandler.js';
import * as customersService from './customers.service.js';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await customersService.listCustomers(req.query);
  res.json({ success: true, data: items, meta });
});

export const stats = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await customersService.customerStats() });
});

export const show = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await customersService.getCustomer(req.params.id) });
});

export const orders = asyncHandler(async (req, res) => {
  const { items, meta } = await customersService.listCustomerOrders(req.params.id, req.query);
  res.json({ success: true, data: items, meta });
});

export const update = asyncHandler(async (req, res) => {
  const customer = await customersService.updateCustomer(req.params.id, req.body);
  res.json({ success: true, message: 'Customer details saved', data: customer });
});

export const remove = asyncHandler(async (req, res) => {
  const { name } = await customersService.deleteCustomer(req.params.id);
  res.json({ success: true, message: `${name}'s account was permanently deleted.` });
});

export const createAddress = asyncHandler(async (req, res) => {
  const address = await customersService.createAddress(req.params.id, req.body);
  res.status(201).json({ success: true, message: 'Address saved', data: address });
});

export const updateAddress = asyncHandler(async (req, res) => {
  const address = await customersService.updateAddress(req.params.id, req.params.addressId, req.body);
  res.json({ success: true, message: 'Address updated', data: address });
});

export const setDefaultAddress = asyncHandler(async (req, res) => {
  const address = await customersService.setDefaultAddress(req.params.id, req.params.addressId);
  res.json({ success: true, message: 'Default address updated', data: address });
});

export const deleteAddress = asyncHandler(async (req, res) => {
  await customersService.deleteAddress(req.params.id, req.params.addressId);
  res.json({ success: true, message: 'Address deleted' });
});