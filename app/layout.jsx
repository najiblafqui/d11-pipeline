import './globals.css';

export const metadata = {
  title: 'D11 Pipeline — Opportunity Board',
  description: 'Opportunity and contact board for D11 Group and Omega Seventh.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
