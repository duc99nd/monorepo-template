import * as fs from 'node:fs';
import * as path from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
// biome-ignore lint/style/useImportType: NestJS DI requires value imports
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import * as streamifier from 'streamifier';

import { v7 as uuidv7 } from 'uuid';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly uploadDir = 'uploads';
  private readonly storageType: 'local' | 'cloudinary';

  constructor(private readonly configService: ConfigService) {
    this.storageType = this.configService.get('STORAGE_TYPE') || 'local';

    if (this.storageType === 'local') {
      this.ensureUploadDir();
    } else {
      const cloudName = this.configService.get('CLOUDINARY_CLOUD_NAME');
      const apiKey = this.configService.get('CLOUDINARY_API_KEY');
      const apiSecret = this.configService.get('CLOUDINARY_API_SECRET');

      if (!cloudName || !apiKey || !apiSecret) {
        this.logger.warn('Missing Cloudinary configuration, falling back to local storage');
        this.storageType = 'local';
        this.ensureUploadDir();
      } else {
        cloudinary.config({
          cloud_name: cloudName,
          api_key: apiKey,
          api_secret: apiSecret,
        });
      }
    }
  }

  private ensureUploadDir() {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  async uploadFile(file: Express.Multer.File): Promise<string> {
    if (this.storageType === 'cloudinary') {
      return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          { folder: 'english-learning' },
          (error, result) => {
            if (error) {
              this.logger.error(`Cloudinary upload failed: ${error.message}`, error);
              return reject(new Error('File upload failed'));
            }
            if (!result) {
              return reject(new Error('Cloudinary upload returned no result'));
            }
            resolve(result.secure_url);
          }
        );

        streamifier.createReadStream(file.buffer).pipe(uploadStream);
      });
    }

    // Local storage fallback
    const fileExt = path.extname(file.originalname);
    const fileName = `${uuidv7()}${fileExt}`;
    const filePath = path.join(this.uploadDir, fileName);

    await fs.promises.writeFile(filePath, file.buffer);
    this.logger.log(`File uploaded locally: ${fileName}`);
    return `/uploads/${fileName}`;
  }
}
