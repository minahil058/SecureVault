import apiClient from './apiClient';

export const encryptLabText = async ({ plaintext, outputFormat = 'hex' }) => {
  const response = await apiClient.post('/encryption-lab/encrypt', {
    plaintext,
    outputFormat,
  });
  return response.data;
};

export const decryptLabText = async ({ ciphertext, iv, authTag, inputFormat = 'hex' }) => {
  const response = await apiClient.post('/encryption-lab/decrypt', {
    ciphertext,
    iv,
    authTag,
    inputFormat,
  });
  return response.data;
};
