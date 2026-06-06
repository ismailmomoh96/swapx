import { Link, useLocation } from 'react-router-dom';
import { Zap, TrendingUp, History, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';

const NAV_ITEMS = [
  { path: '/', label: 'Swap', icon: Zap },
  { path: '/us', label: 'Buy', icon: TrendingUp },
  { path: '/my-orders', label: 'Orders', icon: History },
];

export default function MobileNav() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { user } = useAuth();

  const isActive = (path) => location.pathname === path;

  return null;
}