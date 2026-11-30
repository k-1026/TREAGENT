// 내 아이디 보관소. 로그인하면 서버에서 읽고, 화면들은 useAccount()로 꺼내 쓴다.
//   status: loading(읽는 중) | ready(아이디 있음) | missing(아직 없음 → 아이디 정하기 화면) | unavailable(읽지 못함)
// 가입 때 적은 아이디는 계정 정보(user_metadata.username)에 담겨 온다. 코드 확인 뒤 처음 로그인하면 여기서 서버에 저장한다.
// 읽지 못하면(서버·DB 문제) 앱을 막지 않는다. 아이디는 로그인 편의 값이고 접근 권한이 아니다.
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { useAuth } from './auth_context';
import { ApiResult, getMyUsername, saveMyUsername } from './server_api';
import { readUsername } from './username';

type Status = 'loading' | 'ready' | 'missing' | 'unavailable';
type Loaded = { userId: string; username: string | null; status: 'ready' | 'missing' | 'unavailable' };

type AccountValue = {
  username: string | null;
  status: Status;
  save: (username: string) => Promise<ApiResult<{ username: string }>>;
};

const AccountContext = createContext<AccountValue | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const token = session?.access_token;
  const userId = session?.user.id;
  const wanted = readUsername(session?.user.user_metadata?.username);
  const [data, setData] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!token || !userId) return;
    let cancelled = false;
    const load = async (): Promise<Loaded | null> => {
      const r = await getMyUsername(token);
      if (!r.ok) return null;
      if (r.data.username) return { userId, username: r.data.username, status: 'ready' };
      if (wanted) {
        const saved = await saveMyUsername(token, wanted);
        if (saved.ok) return { userId, username: saved.data.username, status: 'ready' };
      }
      return { userId, username: null, status: 'missing' };
    };
    load().then((next) => {
      if (cancelled) return;
      // 토큰이 갱신되는 중에 실패해도, 이미 읽은 값은 그대로 둔다
      setData((prev) => next ?? (prev?.userId === userId && prev.status === 'ready' ? prev : { userId, username: null, status: 'unavailable' }));
    });
    return () => {
      cancelled = true;
    };
  }, [token, userId, wanted]);

  // 다른 사람이 로그인했을 때 앞 사람의 값이 보이지 않게, 사용자 id가 같을 때만 쓴다
  const current = userId && data?.userId === userId ? data : null;

  const value: AccountValue = {
    username: current?.username ?? null,
    status: current?.status ?? 'loading',
    save: async (username) => {
      if (!token || !userId) return { ok: false, error: 'UNAUTHORIZED' };
      const r = await saveMyUsername(token, username);
      if (r.ok) setData({ userId, username: r.data.username, status: 'ready' });
      return r;
    },
  };

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error('useAccount는 AccountProvider 안에서만 쓸 수 있어요');
  return value;
}
