import './globals.css';

export const metadata = {
  title: 'D11 Command Center',
  description: 'D11 Group and Omega Seventh: projects, counterparties, pipeline and the AI workforce.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
