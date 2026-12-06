import { ethers } from 'ethers';
import type { SendParams } from '../type/wallet';

const transferAbi = ['function transfer(address to, uint256 amount) returns (bool)'],
    /* Shared by the estimate and the send, so the fee shown prices the transaction that goes out. */
    describe = (signer: ethers.Wallet | ethers.HDNodeWallet, params: SendParams): ethers.TransactionRequest => {
        if (params.token === undefined) {
            return { to: params.to, value: ethers.parseUnits(params.amount, params.decimals) };
        }

        const contract = new ethers.Contract(params.token.address, transferAbi, signer);

        return {
            data: contract.interface.encodeFunctionData('transfer', [params.to, ethers.parseUnits(params.amount, params.token.decimals)]),
            to: params.token.address
        };
    };

/** In native base units. */
export const estimateFee = async (provider: ethers.Provider, from: string, signer: ethers.Wallet | ethers.HDNodeWallet, params: SendParams) => {
    const request = describe(signer, params),
        [gas, fees] = await Promise.all([provider.estimateGas({ ...request, from }), provider.getFeeData()]),
        price = fees.maxFeePerGas ?? fees.gasPrice ?? 0n;

    return gas * price;
};

const broadcast = async (signer: ethers.Wallet | ethers.HDNodeWallet, params: SendParams) => {
    const transaction = await signer.sendTransaction(describe(signer, params));

    return transaction.hash;
};

export class PrivateKeyWalletManager {
    private readonly WalletSigner: ethers.Wallet;

    public constructor(privateKey: string) {
        this.WalletSigner = new ethers.Wallet(privateKey);
    }

    public retrieve() {
        return { Private: this.WalletSigner.privateKey, Public: this.WalletSigner.address };
    }

    public async sign(message: string | Uint8Array) {
        return this.WalletSigner.signMessage(message);
    }

    public verify(message: string, signature: string) {
        return ethers.verifyMessage(message, signature) === this.WalletSigner.address;
    }

    public async send(provider: ethers.Provider, params: SendParams) {
        return broadcast(this.WalletSigner.connect(provider), params);
    }

    public async estimate(provider: ethers.Provider, params: SendParams) {
        return estimateFee(provider, this.WalletSigner.address, this.WalletSigner.connect(provider), params);
    }

    public toString() {
        return this.WalletSigner.address;
    }
}

class WalletManager {
    private readonly WalletAddress: string;
    private readonly WalletDerive: ethers.HDNodeWallet;

    public constructor(mnemonic: string, index: number) {
        const normalized = mnemonic.normalize('NFKD'),
            wallet = ethers.HDNodeWallet.fromPhrase(normalized, '', `m/44'/60'/0'`);

        this.WalletDerive = wallet.derivePath(`0/${index}`);
        this.WalletAddress = this.WalletDerive.address;
    }

    public retrieve() {
        return { Private: this.WalletDerive.privateKey, Public: this.WalletDerive.address };
    }

    public async sign(message: string | Uint8Array) {
        return this.WalletDerive.signMessage(message);
    }

    public verify(message: string, signature: string) {
        return ethers.verifyMessage(message, signature) === this.WalletAddress;
    }

    public async send(provider: ethers.Provider, params: SendParams) {
        return broadcast(this.WalletDerive.connect(provider), params);
    }

    public async estimate(provider: ethers.Provider, params: SendParams) {
        return estimateFee(provider, this.WalletAddress, this.WalletDerive.connect(provider), params);
    }

    public toString() {
        return this.WalletAddress;
    }

    public static Generate() {
        const wallet = ethers.Wallet.createRandom();

        return wallet.mnemonic?.phrase;
    }

    public static Validate(mnemonic: string) {
        return ethers.Mnemonic.isValidMnemonic(mnemonic);
    }

    public static Verify(message: string, signature: string) {
        return ethers.verifyMessage(message, signature);
    }

    public static FromPrivateKey(privateKey: string) {
        const hex = privateKey.startsWith('0x') ? privateKey : `0x${privateKey}`;

        return new PrivateKeyWalletManager(hex);
    }

    public static ValidatePrivateKey(privateKey: string) {
        try {
            WalletManager.FromPrivateKey(privateKey);

            return true;
        } catch {
            return false;
        }
    }
}

export default WalletManager;
