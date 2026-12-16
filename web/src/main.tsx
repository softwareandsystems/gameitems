import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cinzel/500.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/alegreya-sans/400.css'
import '@fontsource/alegreya-sans/500.css'
import '@fontsource/alegreya-sans/700.css'
import './index.css'
import App from './App.tsx'
import { RolesProvider } from './lib/roles.tsx'
import { TxProvider } from './lib/tx.tsx'
import { WalletProvider } from './lib/wallet.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WalletProvider>
      <RolesProvider>
        <TxProvider>
          <App />
        </TxProvider>
      </RolesProvider>
    </WalletProvider>
  </StrictMode>,
)
