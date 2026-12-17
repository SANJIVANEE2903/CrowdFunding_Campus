import React from 'react';
import { Footer } from '../components/Footer.tsx';
import { Navbar } from '../components/Navbar.tsx';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F1E8] text-[#292D29]">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
};
