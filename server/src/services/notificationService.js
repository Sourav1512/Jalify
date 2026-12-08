import Notification from '../models/Notification.js';

export async function createNotification({ userId, title, message, type = 'info', link = '/dashboard' }) {
  try {
    return await Notification.create({
      user: userId,
      title,
      message,
      type,
      link,
    });
  } catch (err) {
    console.error('[Notification Error]', err.message);
    return null;
  }
}
