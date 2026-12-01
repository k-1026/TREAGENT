import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';

// EXPO_PUBLIC_ 값은 앱에 그대로 들어갑니다. anon(공개) 키만 넣고, service_role 키는 절대 넣지 않습니다.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Supabase 환경변수가 없습니다. dev/app/.env.example을 .env로 복사해 값을 채우세요.',
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // 구글·카카오 로그인(social_login.ts): 돌아온 주소의 ?code= 를 세션으로 바꾸는 PKCE 방식을 쓴다.
    // 웹은 주소를 자동으로 읽고, 폰은 social_login.ts가 직접 바꾼다. 이메일 코드(verifyOtp)는 영향이 없다.
    flowType: 'pkce',
    detectSessionInUrl: Platform.OS === 'web',
  },
});
