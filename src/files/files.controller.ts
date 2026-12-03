import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import type { Response } from 'express';
import { Public } from '../auth/decorators';

export const uploadDir = () => path.resolve(process.env.UPLOAD_DIR || './uploads');

const ALLOWED = /^(image\/(png|jpe?g|gif|webp|svg\+xml|avif)|video\/(mp4|webm)|application\/pdf)$/;
const MAX_BYTES = 25 * 1024 * 1024;

// Uploads for the EditorJS image tools and course thumbnails. Stored on local
// disk (UPLOAD_DIR) and served back from GET /api/file/:name.
@Controller('file')
export class FilesController {
  constructor(private readonly config: ConfigService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_BYTES },
      fileFilter: (_req, file, cb) =>
        ALLOWED.test(file.mimetype) ? cb(null, true) : cb(new BadRequestException('Unsupported file type'), false),
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          fs.mkdirSync(uploadDir(), { recursive: true });
          cb(null, uploadDir());
        },
        filename: (_req, file, cb) => {
          const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 10);
          cb(null, `${Date.now()}-${randomUUID()}${ext}`);
        },
      }),
    }),
  )
  upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file uploaded (field name must be "file")');
    const base = (this.config.get<string>('PUBLIC_URL') || '').replace(/\/+$/, '');
    return { success: true, message: 'Image/File uploaded successfully', url: `${base}/api/file/${file.filename}` };
  }

  @Public()
  @Get(':name')
  serve(@Param('name') name: string, @Res() res: Response) {
    const safe = path.basename(name);
    const file = path.join(uploadDir(), safe);
    if (safe !== name || !fs.existsSync(file)) throw new NotFoundException('File not found');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (safe.endsWith('.svg')) res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
    res.sendFile(file);
  }
}
