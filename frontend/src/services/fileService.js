import apiClient from './apiClient';

export const uploadFile = async (file, onUploadProgress) => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post('/files/upload', formData, {
    timeout: 60000,
    headers: {
      'Content-Type': undefined,
    },
    onUploadProgress: (progressEvent) => {
      if (typeof onUploadProgress !== 'function') return;
      if (progressEvent.total && progressEvent.total > 0) {
        const percent = Math.min(
          100,
          Math.round((progressEvent.loaded * 100) / progressEvent.total)
        );
        onUploadProgress(percent);
      }
    },
  });

  return response.data;
};

export const fetchFiles = async () => {
  const response = await apiClient.get('/files');
  return response.data?.data?.files || [];
};

export const downloadFile = async (fileId) => {
  const response = await apiClient.get(`/files/${fileId}/download`, {
    responseType: 'blob',
    timeout: 60000,
  });
  return response.data;
};

export const deleteFile = async (fileId) => {
  const response = await apiClient.delete(`/files/${fileId}`);
  return response.data;
};

export const downloadEncryptedFile = async (fileId) => {
  const response = await apiClient.get(`/files/${fileId}/download-encrypted`, {
    responseType: 'blob',
    timeout: 60000,
  });
  return response.data;
};
