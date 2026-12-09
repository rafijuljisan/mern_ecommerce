import multer from 'multer';
import { MAX_FILE_KB, MAX_FILES, SIZE_ERROR, validateUpload } from '../services/chatStorage.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Reads the optional attachments of a chat message (multipart: files / files[] / files[0] ...) and checks
 * them with Laravel's rules: at most 5 files, 10 MB each, allowed types only. Sets req.chatFiles.
 */
const parser = multer({ storage: multer.memoryStorage(), limits: { files: MAX_FILES, fileSize: MAX_FILE_KB * 1024 } }).any();
const FIELD = /^files(\[\d*\])?$/;

const invalid = (errors) => new ApiError(422, 'The given data was invalid.', errors);
const tooMany = () => invalid([{ field: 'files', message: `The files field must not have more than ${MAX_FILES} items.` }]);

export function chatUpload(req, res, next) {
  req.chatFiles = [];
  if (!req.is('multipart/form-data')) return next();

  return parser(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(invalid([{ field: 'files.0', message: SIZE_ERROR }]));
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') return next(tooMany());
      return next(err);
    }

    const errors = [];
    const files = [];
    (req.files ?? [])
      .filter((file) => FIELD.test(file.fieldname))
      .forEach((file, index) => {
        const checked = validateUpload(file);
        if (checked.error) errors.push({ field: `files.${index}`, message: checked.error });
        else files.push(checked);
      });

    if (errors.length) return next(invalid(errors));
    req.chatFiles = files;
    return next();
  });
}