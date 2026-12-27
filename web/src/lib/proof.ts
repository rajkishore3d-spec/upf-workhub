import { api } from './api';

// Uploads the chosen proof image for a task and returns its server path (e.g. /uploads/proofs/<id>.png)
export async function uploadProofImage(taskId: string | number, file: File): Promise<string> {
  const form = new FormData();
  form.append('image', file);
  const res = await api.post(`/tasks/${taskId}/proof-image`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return res.data.url as string;
}

export function proofErrorMessage(err: any): string {
  return err?.response?.data?.error || 'Could not submit. Please check your connection and try again.';
}
