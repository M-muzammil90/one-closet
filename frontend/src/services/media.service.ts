import { api } from './api';

export interface UploadedMedia {
  _id: string;
  name: string;
  url: string;
  publicId?: string;
  category?: string;
  alt?: string;
  sizeLabel?: string;
  mimeType?: string;
  width?: number;
  height?: number;
  createdAt?: string;
}

export async function uploadMedia(file: File, opts?: { category?: string; folder?: string; alt?: string }): Promise<UploadedMedia> {
  const form = new FormData();
  form.append('file', file);
  if (opts?.category) form.append('category', opts.category);
  if (opts?.folder) form.append('folder', opts.folder);
  if (opts?.alt) form.append('alt', opts.alt);
  const res = await api.post('/media/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  return res.data.data.item as UploadedMedia;
}

export async function listMedia(): Promise<UploadedMedia[]> {
  const res = await api.get('/media');
  return (res.data.data.items || []) as UploadedMedia[];
}

export async function deleteMedia(id: string): Promise<void> {
  await api.delete(`/media/${id}`);
}
