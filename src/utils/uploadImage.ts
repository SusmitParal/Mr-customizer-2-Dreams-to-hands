export const CDN_UPLOAD_ENDPOINT = 'https://mrcustomizer-cdn.mrcustomizerapp.workers.dev/upload';

export interface UploadDesignResponse {
  url: string;
}

export async function uploadDesignImage(
  fileOrBlob: Blob | File,
  folder = 'designs'
): Promise<string> {
  const formData = new FormData();

  if (fileOrBlob instanceof File) {
    formData.append('file', fileOrBlob, fileOrBlob.name || `design-${Date.now()}.jpg`);
  } else {
    const ext = fileOrBlob.type === 'image/png' ? 'png' : 'jpg';
    formData.append('file', fileOrBlob, `design-${Date.now()}.${ext}`);
  }
  formData.append('folder', folder);

  const response = await fetch(CDN_UPLOAD_ENDPOINT, {
    method: 'POST',
    body: formData,
  });

  let payload: Partial<UploadDesignResponse> & { error?: string; message?: string } = {};
  try {
    payload = (await response.json()) as Partial<UploadDesignResponse> & {
      error?: string;
      message?: string;
    };
  } catch {
    // Non-JSON response handled below
  }

  if (!response.ok || !payload?.url) {
    throw new Error(
      payload?.error ||
        payload?.message ||
        `Upload failed (HTTP ${response.status}). Your local edits are still safe — please retry.`
    );
  }

  return payload.url;
}
