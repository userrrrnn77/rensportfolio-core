export type SerializedContactMessage = {
  id: string;
  name: string;
  email: string;
  message: string;
  isRead: boolean;
  forwardedToWeb3Forms: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ContactMessageListQuery = {
  page?: string;
  limit?: string;
  unreadOnly?: string;
};
