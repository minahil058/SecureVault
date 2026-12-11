import apiClient from './apiClient';

export const fetchMyAuditLogs = async () => {
  const response = await apiClient.get('/audit/my-logs');
  return response.data;
};