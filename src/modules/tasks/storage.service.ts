import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class StorageService {
    private readonly logger = new Logger(StorageService.name);
    private readonly client: SupabaseClient;
    private readonly bucket: string;

    constructor(config: ConfigService) {
        this.client = createClient(
            config.getOrThrow<string>('SUPABASE_URL'),
            config.getOrThrow<string>('SUPABASE_SECRET_KEY'), 
            
            { auth: { persistSession: false } },
        );
        this.bucket = config.get<string>('SUPABASE_BUCKET', 'task-attachments');
        
        
    }

    async upload(path: string, file: Buffer, contentType: string): Promise<void> {
        const { error } = await this.client.storage.from(this.bucket).upload(path, file, { contentType, upsert: false });
        if (error) {
            this.logger.error(`Upload failed: ${error.message}`);
            throw new InternalServerErrorException('File upload failed');
        }
    }

    // Cleanup must never break the request, so errors are only logged
    async remove(paths: string[]): Promise<void> {
        if (paths.length === 0) return;
        const { error } = await this.client.storage.from(this.bucket).remove(paths);
        if (error) this.logger.warn(`Could not delete ${paths.length} file(s): ${error.message}`);
    }

    // Link expires after 5 minutes. `download` makes the browser save it with the original name.
    async getSignedUrl(path: string, downloadName: string, expiresIn = 300): Promise<string> {
        const { data, error } = await this.client.storage.from(this.bucket).createSignedUrl(path, expiresIn, { download: downloadName });
        if (error || !data) throw new InternalServerErrorException('Could not create download link');
        return data.signedUrl;
    }
}