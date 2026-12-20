import './globals.css';
import RegisterSW from '../components/RegisterSW';

export const metadata = {
  title: 'D11 Command Center',
  description: 'D11 Group and Omega Seventh: projects, counterparties, pipeline and the AI workforce.',
  manifest: '/manifest.webmanifest',
  applicationName: 'D11',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'D11' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
};

export const viewport = {
  themeColor: '#060505',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
