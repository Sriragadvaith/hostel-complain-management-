import './globals.css';
import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import CinematicCursor from '../components/ui/CinematicCursor';

const sans = Inter({
  subsets: ['latin'],
  weight: ['200', '300', '400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});
const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'HostelMind AI | From Complaint to Confirmed Resolution',
  description: 'Autonomous hostel maintenance intelligence with human-confirmed outcomes',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <div className="grain-overlay" aria-hidden="true" />
        <CinematicCursor />
        {children}
      </body>
    </html>
  );
}
