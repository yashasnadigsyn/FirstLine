import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createCustomer, loginCustomer } from '../api/endpoints';
import { useAuth } from '../hooks/useAuth';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isRegister) {
        if (!name.trim()) {
          setError('Please enter your name.');
          setLoading(false);
          return;
        }
        if (!email.trim() && !phone.trim()) {
          setError('Please enter an email or phone number.');
          setLoading(false);
          return;
        }
        const customer = await createCustomer({
          name: name.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
        });
        login(customer.id, customer.name);
        navigate('/rooms');
      } else {
        if (!email.trim() && !phone.trim()) {
          setError('Please enter your email or phone number to login.');
          setLoading(false);
          return;
        }
        const customer = await loginCustomer({
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
        });
        login(customer.id, customer.name);
        navigate('/rooms');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to login. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <h1 className="text-3xl font-bold text-center mb-8">
        {isRegister ? 'Create Account' : 'Login'}
      </h1>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-md p-6 space-y-4">
        {isRegister && (
          <div>
            <label className="block text-sm font-medium mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required={isRegister}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
              placeholder="Your name"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium mb-1">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
            placeholder="you@example.com"
          />
        </div>

        {!isRegister && (
          <p className="text-xs text-gray-500">Or login with phone number below.</p>
        )}

        <div>
          <label className="block text-sm font-medium mb-1">Phone Number</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
            placeholder="+91 9876543210"
          />
        </div>

        {error && <div className="text-red-600 text-sm">{error}</div>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-amber-500 text-iron-900 py-3 rounded-lg font-bold hover:bg-amber-400 transition-colors disabled:opacity-50"
        >
          {loading ? 'Please wait...' : isRegister ? 'Create Account' : 'Login'}
        </button>

        <p className="text-center text-sm text-gray-500">
          {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            type="button"
            onClick={() => setIsRegister(!isRegister)}
            className="text-amber-600 hover:underline font-medium"
          >
            {isRegister ? 'Login instead' : 'Register'}
          </button>
        </p>
      </form>
    </div>
  );
}
