import './globals.css';

export const metadata = {
    title: 'Claude Agent Chat',
    description: 'Local Electron powered Claude interface',
}

export default function RootLayout({ children }) {
    return (
        <html lang="en">
            <body>{children}</body>
        </html>
    )
}
