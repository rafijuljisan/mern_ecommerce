import { z } from 'zod';

const emptyToUndefined = (value) => (value === '' || value === null ? undefined : value);

const optionalInt = (min = 1, max = 2_000_000_000) =>
  z.preprocess(emptyToUndefined, z.coerce.number().int().min(min).max(max).optional());

const optionalText = (max) => z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());

export const bookCourierSchema = {
  body: z
    .object({
      courier: z.enum(['steadfast', 'carrybee']),

      // Steadfast
      districtName: optionalText(100),
      thanaName: optionalText(100),

      // Carrybee
      cityId: optionalInt(),
      zoneId: optionalInt(),
      areaId: optionalInt(),
      storeId: optionalText(100),
      deliveryType: optionalInt(1, 2),
      weightGrams: optionalInt(1, 25000),
    })
    .superRefine((value, ctx) => {
      if (value.courier === 'steadfast') {
        if (!value.districtName) ctx.addIssue({ code: 'custom', path: ['districtName'], message: 'Select a district' });
        if (!value.thanaName) ctx.addIssue({ code: 'custom', path: ['thanaName'], message: 'Select a thana' });
      }

      if (value.courier === 'carrybee') {
        if (!value.cityId) ctx.addIssue({ code: 'custom', path: ['cityId'], message: 'Select a city' });
        if (!value.zoneId) ctx.addIssue({ code: 'custom', path: ['zoneId'], message: 'Select a zone' });
      }
    }),
};

export const returnRequestSchema = {
  body: z.object({ reason: optionalText(500) }),
};

export const pickupRequestSchema = {
  body: z.object({
    quantity: optionalInt(1, 9999),
    note: optionalText(500),
  }),
};

const positiveInt = z.coerce.number().int().positive();

export const carrybeeCityParams = z.object({ cityId: positiveInt });
export const carrybeeZoneParams = z.object({ cityId: positiveInt, zoneId: positiveInt });