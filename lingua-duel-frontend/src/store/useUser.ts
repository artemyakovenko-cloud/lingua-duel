import { create } from 'zustand';
import { post } from '../lib/api';

type State = { userId: string | null; nickname: string; ready: boolean; rename: (nickname: string) => Promise<void>; };

export const useUser = create<State>((set, get) => ({
  userId: null,
  nickname: '',
  ready: false,
  rename: async (nickname: string) => {
    const userId = get().userId!;
    await post('/auth/rename', { userId, nickname });
    set({ nickname });
  }
}));

// auto guest init
(async () => {
  try {
    const raw = localStorage.getItem('lingua_user');
    if (raw) {
      const u = JSON.parse(raw);
      useUser.setState({ userId: u.userId, nickname: u.nickname, ready: true });
    } else {
      const res = await post<{ userId: string; nickname: string }>('/auth/guest', {});
      localStorage.setItem('lingua_user', JSON.stringify(res));
      useUser.setState({ userId: res.userId, nickname: res.nickname, ready: true });
    }
  } catch (e) {
    console.error(e);
    useUser.setState({ ready: true });
  }
})();
