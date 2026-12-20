import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthModal from '@/components/AuthModal';
import { useAuth } from '@/lib/AuthContext';

// Direct /login link: same blurred popup as the Navbar buttons.
export default function Login() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true });
  }, [isAuthenticated, navigate]);

  return (
    <AuthModal
      mode="login"
      onClose={() => navigate('/')}
      onSwitch={(m) => navigate(m === 'login' ? '/login' : '/signup')}
    />
  );
}
