export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string; details?: unknown };
}

const DEFAULT_BASE_URL =
  typeof window !== 'undefined' && window.location.protocol.startsWith('http')
    ? ''
    : 'http://127.0.0.1:3101';

export function buildApiUrl(path: string, baseUrl: string = DEFAULT_BASE_URL): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `${cleanBase}${cleanPath}`;
}

export function unwrapApiResponse<T>(payload: ApiResponse<T>): T {
  if (!payload.ok) {
    throw new Error(payload.error?.message || '请求失败');
  }
  return payload.data as T;
}

/**
 * `@dcloudio/types` 的 `uni.request` method 联合未收录 PATCH，
 * 但运行时（H5 走 XHR、APP-PLUS 走原生网络层）完全支持，这里做一次窄化断言。
 */
type UniRequestMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'OPTIONS' | 'HEAD' | 'TRACE' | 'CONNECT';

export async function apiRequest<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'; body?: unknown } = {}
): Promise<T> {
  const url = buildApiUrl(path);
  const method = options.method ?? 'GET';

  if (typeof uni !== 'undefined' && typeof uni.request === 'function') {
    return new Promise<T>((resolve, reject) => {
      uni.request({
        url,
        method: method as UniRequestMethod,
        data: options.body as Record<string, unknown> | undefined,
        header: options.body !== undefined ? { 'Content-Type': 'application/json' } : {},
        success: (res) => {
          try {
            resolve(unwrapApiResponse<T>(res.data as ApiResponse<T>));
          } catch (err) {
            reject(err);
          }
        },
        fail: (err) => reject(new Error(err.errMsg || '网络请求失败'))
      });
    });
  }

  const resp = await fetch(url, {
    method,
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const json = (await resp.json()) as ApiResponse<T>;
  return unwrapApiResponse<T>(json);
}

export async function uploadBase64Image(base64: string, filename = 'photo.png'): Promise<string> {
  const data = await apiRequest<{ url: string }>('/api/uploads', {
    method: 'POST',
    body: { base64, filename, mimeType: 'image/png' }
  });
  return data.url;
}

export function parseUploadFileResult(rawData: string): string {
  let parsed: ApiResponse<{ url: string }>;
  try {
    parsed = JSON.parse(rawData) as ApiResponse<{ url: string }>;
  } catch {
    throw new Error('上传响应解析失败');
  }
  const data = unwrapApiResponse<{ url: string }>(parsed);
  if (!data?.url) {
    throw new Error('上传成功但未返回图片地址');
  }
  return data.url;
}

export async function chooseAndUploadImage(): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    uni.chooseImage({
      count: 1,
      sizeType: ['compressed', 'original'],
      sourceType: ['album', 'camera'],
      success: (chooseRes) => {
        const tempPath = Array.isArray(chooseRes.tempFilePaths)
          ? chooseRes.tempFilePaths[0]
          : chooseRes.tempFilePaths;
        if (!tempPath) {
          reject(new Error('未选择图片'));
          return;
        }
        uni.uploadFile({
          url: buildApiUrl('/api/uploads'),
          filePath: tempPath,
          name: 'file',
          success: (uploadRes) => {
            try {
              resolve(parseUploadFileResult(uploadRes.data));
            } catch (err) {
              reject(err);
            }
          },
          fail: (err) => reject(new Error(err.errMsg || '图片上传失败'))
        });
      },
      fail: (err) => reject(new Error(err.errMsg || '已取消选择图片'))
    });
  });
}
