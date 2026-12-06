/** Kept apart from `storage.ts` so the platform layer can name keys without importing it. */
export type StorageKey =
    | 'App.Language'
    | 'App.Theme'
    | 'App.Network'
    | 'App.Networks'
    | 'Wallet.Mnemonic'
    | 'Wallet.Password'
    | 'Wallet.Name'
    | 'Wallet.Accounts'
    | 'Wallet.Active'
    | 'Wallet.Tokens'
    | 'Wallet.TokensHidden'
    | 'Wallet.BackupReminder'
    | 'Wallet.Biometric'
    | 'Browser.View'
    | 'Browser.History'
    | 'Browser.Favorites'
    | 'Browser.Connections';
