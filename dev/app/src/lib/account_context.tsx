// 내 아이디와 가입 마무리 상태 보관소. 로그인하면 서버에서 읽고, 화면들은 useAccount()로 꺼내 쓴다.
//   status: loading(읽는 중) | ready(아이디·비밀번호·이메일 인증 모두 있음)
//         | missing(하나라도 없음 → 가입 마무리 화면 /set_username) | unavailable(읽지 못함)
// 간편 로그인과 아이디 로그인을 둘 다 쓸 수 있게, 어느 길로 가입하든 아이디·비밀번호·이메일 인증을 모두 갖춰야 한다.
// 가입 때 적은 아이디는 계정 정보(user_metadata.username)에 담겨 온다. 코드 확인 뒤 처음 로그인하면 여기서 서버에 저장한다.
// 읽지 못하면(서버·DB 문제) 앱을 막지 않는다. 아이디는 로그인 편의 값이고 접근 권한이 아니다.
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { useAuth } from './auth_context';
import { logAuthError } from './auth_debug';
import { ApiResult, getMyUsername, saveMyUsername } from './server_api';
import { supabase } from './supabase';
import { readUsername } from './username';

type Status = 'loading' | 'ready' | 'missing' | 'unavailable';
type Loaded = {
  userId: string;
  username: string | null;
  hasPassword: boolean;
  emailVerified: boolean;
  status: 'ready' | 'missing' | 'unavailable';
};

type AccountValue = {
  username: string | null;
  hasPassword: boolean;
  emailVerified: boolean;
  status: Status;
  save: (username: string) => Promise<ApiResult<{ username: string }>>;
  // 비밀번호를 정한다. 성공하면 null, 실패하면 보여 줄 문구.
  savePassword: (password: string) => Promise<string | null>;
};

const AccountContext = createContext<AccountValue | null>(null);

const statusOf = (username: string | null, hasPassword: boolean, emailVerified: boolean): 'ready' | 'missing' =>
  username && hasPassword && emailVerified ? 'ready' : 'missing';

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
      if (!r.ok) {
        logAuthError('내 아이디·가입 상태 읽기(GET /account/username)', r.error);
        return null;
      }
      // 옛 서버는 두 값을 주지 않는다. 그때는 막지 않도록 있는 것으로 본다.
      const hasPassword = r.data.hasPassword !== false;
      const emailVerified = r.data.emailVerified !== false;
      let username = r.data.username;
      if (!username && wanted) {
        const saved = await saveMyUsername(token, wanted);
        if (saved.ok) username = saved.data.username;
      }
      return { userId, username, hasPassword, emailVerified, status: statusOf(username, hasPassword, emailVerified) };
    };
    load().then((next) => {
      if (cancelled) return;
      // 토큰이 갱신되는 중에 실패해도, 이미 읽은 값은 그대로 둔다
      setData((prev) =>
        next ??
        (prev?.userId === userId && prev.status === 'ready'
          ? prev
          : { userId, username: null, hasPassword: true, emailVerified: true, status: 'unavailable' }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [token, userId, wanted]);

  // 다른 사람이 로그인했을 때 앞 사람의 값이 보이지 않게, 사용자 id가 같을 때만 쓴다
  const current = userId && data?.userId === userId ? data : null;

  const value: AccountValue = {
    username: current?.username ?? null,
    hasPassword: current?.hasPassword ?? false,
    emailVerified: current?.emailVerified ?? false,
    status: current?.status ?? 'loading',
    save: async (username) => {
      if (!token || !userId || !current) return { ok: false, error: 'UNAUTHORIZED' };
      const r = await saveMyUsername(token, username);
      if (!r.ok) logAuthError('가입 마무리 아이디 저장(POST /account/username)', r.error);
      if (r.ok) {
        setData({ ...current, username: r.data.username, status: statusOf(r.data.username, current.hasPassword, current.emailVerified) });
      }
      return r;
    },
    savePassword: async (password) => {
      if (!current) return '로그인이 풀렸어요. 다시 로그인해 주세요.';
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        logAuthError('가입 마무리 비밀번호 저장(updateUser)', error);
        if (error.code === 'weak_password') return '비밀번호가 너무 쉬워요. 다른 비밀번호를 써 주세요.';
        if (error.code === 'reauthentication_needed') return '보안을 위해 로그아웃한 뒤 다시 로그인해서 정해 주세요.';
        return '비밀번호를 저장하지 못했어요. 잠시 뒤 다시 해 주세요.';
      }
      setData({ ...current, hasPassword: true, status: statusOf(current.username, true, current.emailVerified) });
      return null;
    },
  };

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error('useAccount는 AccountProvider 안에서만 쓸 수 있어요');
  return value;
}
