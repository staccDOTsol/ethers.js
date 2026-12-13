/**
 *  [[HolosolJsonRpcProvider]] connects to the Holosol x402 v2 SuperRPC
 *  gateway (``https://holosol.xyz``) across all 13 supported EVM chains
 *  with automatic HTTP ``402 PAYMENT-REQUIRED`` negotiation, reusable
 *  session tokens, and Zero-SDK ``/s/{token}/evm/{chain}`` URLs.
 *
 *  **Supported EVM Chains (13)**
 *
 *  - Ethereum (``ethereum``, ``mainnet``, ``1``)
 *  - Base (``base``, ``8453``)
 *  - Arbitrum One (``arbitrum``, ``42161``)
 *  - OP Mainnet (``optimism``, ``10``)
 *  - Polygon PoS (``polygon``, ``matic``, ``137``)
 *  - Avalanche C-Chain (``avalanche``, ``43114``)
 *  - BNB Chain (``bnb``, ``56``)
 *  - Monad (``monad``, ``143``)
 *  - Sei EVM (``sei``, ``1329``)
 *  - X Layer (``xlayer``, ``196``)
 *  - HyperEVM (``hyperevm``, ``999``)
 *  - Elysium (``elysium``, ``99901``)
 *  - Robinhood Chain (``robinhood``, ``4663``)
 *
 *  @_subsection: api/providers/thirdparty:Holosol  [providers-holosol]
 */
import { FetchRequest } from "../utils/index.js";
import { Network } from "./network.js";
import { JsonRpcProvider } from "./provider-jsonrpc.js";
import type { FetchGetUrlFunc } from "../utils/index.js";
import type { AbstractProvider } from "./abstract-provider.js";
import type { Networkish } from "./network.js";
import type { JsonRpcApiProviderOptions } from "./provider-jsonrpc.js";
export declare const HOLOSOL_EVM_BASE_URL = "https://holosol.xyz";
export declare const HOLOSOL_X402_VERSION = 2;
export declare const HOLOSOL_PAYMENT_REQUIRED_HEADER = "PAYMENT-REQUIRED";
export declare const HOLOSOL_PAYMENT_SIGNATURE_HEADER = "PAYMENT-SIGNATURE";
export declare const HOLOSOL_PAYMENT_RESPONSE_HEADER = "PAYMENT-RESPONSE";
/**
 *  Default mainnet x402 v2 facilitators (PayAI, Kobaru, Ultravioleta).
 */
export declare const HOLOSOL_PREFERRED_FACILITATORS: readonly ["https://facilitator.payai.network", "https://facilitator.kobaru.io", "https://facilitator.ultravioletadao.xyz"];
export type HolosolEvmChainSlug = "ethereum" | "base" | "arbitrum" | "optimism" | "polygon" | "avalanche" | "bnb" | "monad" | "sei" | "xlayer" | "hyperevm" | "elysium" | "robinhood";
export type HolosolEvmChainInfo = Readonly<{
    slug: HolosolEvmChainSlug;
    chainId: number;
    caip2: `eip155:${number}`;
    name: string;
}>;
/**
 *  All 13 EVM chains served by Holosol x402 v2 SuperRPC
 *  (``https://holosol.xyz/evm/{chain}`` and Zero-SDK ``/s/{token}/evm/{chain}``).
 */
export declare const HOLOSOL_EVM_CHAINS: Readonly<Record<HolosolEvmChainSlug, HolosolEvmChainInfo>>;
export declare const HOLOSOL_EVM_CHAIN_BY_ID: Readonly<Record<number, HolosolEvmChainSlug>>;
export type HolosolEvmChainInput = HolosolEvmChainSlug | "4663" | Networkish;
export type HolosolEvmUrlOptions = {
    /** Override Holosol gateway origin (defaults to ``https://holosol.xyz``). */
    baseUrl?: string;
    /** Optional dApp identifier attached as ``?app=<appId>``. */
    appId?: string;
    /** Optional Zero-SDK session token to route via ``/s/{token}/evm/{chain}``. */
    zeroSdkToken?: string;
};
export type HolosolPaymentRequirements = Readonly<{
    scheme: string;
    network: string;
    amount: string;
    asset: string;
    payTo: string;
    maxTimeoutSeconds: number;
    extra?: Readonly<Record<string, unknown>>;
}>;
export type HolosolPaymentResource = Readonly<{
    url: string;
    description?: string;
    mimeType?: string;
    serviceName?: string;
    tags?: readonly string[];
}>;
export type HolosolPaymentRequired = Readonly<{
    x402Version: number;
    error?: string;
    resource?: HolosolPaymentResource;
    accepts: readonly HolosolPaymentRequirements[];
    extensions?: Readonly<Record<string, unknown>>;
}>;
export type HolosolPaymentPayload = Readonly<{
    x402Version: number;
    resource?: HolosolPaymentResource;
    accepted: HolosolPaymentRequirements;
    payload: Readonly<Record<string, unknown>>;
    extensions?: Readonly<Record<string, unknown>>;
}>;
export type HolosolPaymentResponse = Readonly<{
    success: boolean;
    transaction?: string;
    network?: string;
    payer?: string;
    creditsCharged?: number;
    creditsRemaining?: number;
    sessionToken?: string;
    errorReason?: string;
}>;
export type HolosolPaymentMetrics = Readonly<{
    execUs: number;
    actualCredits: number;
    creditsRemaining?: number;
}>;
export type HolosolPaymentPayHandler = (required: HolosolPaymentRequired, selectedRequirement: HolosolPaymentRequirements) => Promise<HolosolPaymentPayload> | HolosolPaymentPayload;
export type HolosolRequirementSelectorOptions = {
    /** Optional hard cap on atomic ``amount`` accepted before invoking ``payHandler``. */
    maxAmount?: bigint | number | string;
    /** Prefer gasless rails advertising ``extra.feePayer`` (defaults to ``true``). */
    preferGasless?: boolean;
    /** Ordered facilitator URLs or substrings to prefer (defaults to PayAI, Kobaru, Ultravioleta). */
    preferredFacilitators?: readonly string[];
    /** Optional CAIP-2 network allowlist (e.g. ``["eip155:8453"]``). */
    preferredNetworks?: readonly string[];
    /** Optional scheme allowlist (e.g. ``["exact"]``). */
    preferredSchemes?: readonly string[];
};
export type HolosolX402Options = HolosolRequirementSelectorOptions & {
    /** Optional dApp identifier attached as ``?app=<appId>`` when not already present. */
    appId?: string;
    /** Underlying ethers ``FetchGetUrlFunc`` (defaults to ethers' active ``FetchRequest`` transport). */
    getUrlFunc?: FetchGetUrlFunc;
    /** Optional hook fired whenever HTTP ``402`` is received and decoded. */
    onPaymentRequired?: (required: HolosolPaymentRequired, selectedRequirement: HolosolPaymentRequirements) => void;
    /** Optional hook fired whenever ``PAYMENT-RESPONSE`` is returned. */
    onPaymentResponse?: (response: HolosolPaymentResponse, metrics: HolosolPaymentMetrics) => void;
    /** Async callback invoked on HTTP ``402`` to produce a signed x402 v2 ``PAYMENT-SIGNATURE`` payload. */
    payHandler?: HolosolPaymentPayHandler;
    /** Optional funded session token reused via ``Authorization: Bearer <token>`` (or ``/s/{token}`` when ``useZeroSdkUrl`` is ``true``). */
    sessionToken?: string;
    /** Optional Zero-SDK session token routed directly via plain ``/s/{token}/evm/{chain}`` URLs. */
    zeroSdkToken?: string;
    /** When ``true``, route cached/supplied session tokens through Zero-SDK ``/s/{token}/evm/{chain}`` URLs instead of Bearer headers. */
    useZeroSdkUrl?: boolean;
};
export type HolosolJsonRpcProviderOptions = JsonRpcApiProviderOptions & HolosolX402Options & {
    /** Override Holosol gateway origin (defaults to ``https://holosol.xyz``). */
    baseUrl?: string;
};
export type HolosolZeroSdkClaimOptions = Omit<HolosolX402Options, "zeroSdkToken" | "useZeroSdkUrl"> & {
    /** Override Holosol gateway origin (defaults to ``https://holosol.xyz``). */
    baseUrl?: string;
    /** Optional JSON body forwarded to ``POST /x402/claim`` (e.g. budget or metadata). */
    body?: Record<string, unknown>;
};
export type HolosolZeroSdkClaimResult = Readonly<{
    sessionToken: string;
    solanaUrl: string;
    evmUrls: Readonly<Record<HolosolEvmChainSlug, string>>;
    raw: Readonly<Record<string, unknown>>;
}>;
/**
 *  Encodes %%value%% as a UTF-8 JSON base64 string (x402 v2 header format).
 */
export declare function encodeHolosolBase64Json(value: unknown): string;
/**
 *  Decodes a base64 or base64url encoded JSON string (x402 v2 header format).
 */
export declare function decodeHolosolBase64Json<T>(encoded: string): T;
/**
 *  Resolves any of the 13 supported Holosol EVM chains from a slug,
 *  alias (e.g. ``"mainnet"``, ``"matic"``, ``"4663"``), CAIP-2 ID
 *  (e.g. ``"eip155:8453"``), numeric/bigint chain ID, or ethers [[Network]].
 */
export declare function resolveHolosolEvmChain(chain: HolosolEvmChainInput): HolosolEvmChainInfo;
/**
 *  Resolves the Holosol SuperRPC URL for any of the 13 supported EVM chains:
 *  - Standard x402 v2 URL: ``https://holosol.xyz/evm/{chain}``
 *  - Zero-SDK session URL (when ``zeroSdkToken`` is provided):
 *    ``https://holosol.xyz/s/{token}/evm/{chain}``
 */
export declare function resolveHolosolEvmUrl(chain: HolosolEvmChainInput, options?: HolosolEvmUrlOptions): string;
/**
 *  Picks the highest-priority x402 v2 payment requirement from
 *  ``PAYMENT-REQUIRED.accepts[]``.
 */
export declare function selectHolosolPaymentRequirement(required: HolosolPaymentRequired, options?: HolosolRequirementSelectorOptions): HolosolPaymentRequirements;
export type HolosolX402SessionState = {
    getSessionToken: () => string | undefined;
    setSessionToken: (token: string | undefined) => void;
};
/**
 *  Creates an ethers [[FetchGetUrlFunc]] that handles Holosol x402 v2
 *  HTTP ``402 PAYMENT-REQUIRED`` challenges, ``PAYMENT-SIGNATURE`` retries,
 *  ``PAYMENT-RESPONSE`` session token reuse, and Zero-SDK ``/s/{token}/evm/{chain}``
 *  path routing.
 */
export declare function createHolosolX402GetUrl(options?: HolosolX402Options, sessionState?: HolosolX402SessionState): FetchGetUrlFunc;
/**
 *  Claims a Zero-SDK funded session token from ``POST https://holosol.xyz/x402/claim``
 *  (negotiating HTTP ``402 PAYMENT-REQUIRED`` via ``payHandler`` if required) and
 *  returns ready-to-use ``/s/{token}/evm/{chain}`` URLs for all 13 EVM chains.
 */
export declare function claimHolosolZeroSdkSession(options?: HolosolZeroSdkClaimOptions): Promise<HolosolZeroSdkClaimResult>;
/**
 *  The **HolosolJsonRpcProvider** connects to Holosol SuperRPC
 *  (``https://holosol.xyz/evm/{chain}`` or Zero-SDK ``/s/{token}/evm/{chain}``)
 *  across all 13 supported EVM chains with built-in x402 v2 auto-pay and
 *  reusable session caching.
 *
 *  @example:
 *    // Standard x402 v2 auto-pay
 *    const provider = new HolosolJsonRpcProvider("base", { payHandler });
 *
 *    // Zero-SDK funded session URL (/s/{token}/evm/robinhood)
 *    const provider = new HolosolJsonRpcProvider("robinhood", {
 *        zeroSdkToken: "hs_your_funded_session_token"
 *    });
 */
export declare class HolosolJsonRpcProvider extends JsonRpcProvider {
    #private;
    /**
     *  Resolved Holosol EVM chain metadata (slug, chainId, CAIP-2, display name).
     */
    readonly chainInfo: HolosolEvmChainInfo;
    /**
     *  Holosol gateway origin URL (default: ``https://holosol.xyz``).
     */
    readonly baseUrl: string;
    /**
     *  Initial resolved JSON-RPC endpoint URL.
     */
    readonly endpointUrl: string;
    /**
     *  Creates a new **HolosolJsonRpcProvider** for any of the 13 Holosol EVM chains.
     *  Defaults to Ethereum mainnet (``"ethereum"``) when %%chain%% is omitted.
     */
    constructor(chain?: HolosolEvmChainInput, options?: HolosolJsonRpcProviderOptions);
    /**
     *  The currently active session token (supplied or learned from ``PAYMENT-RESPONSE``).
     */
    get sessionToken(): string | undefined;
    set sessionToken(value: string | undefined);
    _getProvider(chainId: number): AbstractProvider;
    /**
     *  Returns an ethers [[Network]] configured for the given Holosol EVM %%chain%%.
     *  Preserves built-in ethers plugins (such as ENS) for known networks and
     *  assigns canonical names for newer EVM chains (e.g. Monad, Sei, HyperEVM,
     *  Elysium, Robinhood).
     */
    static getNetwork(chain: HolosolEvmChainInput): Network;
    /**
     *  Returns a configured [[FetchRequest]] targeting the Holosol SuperRPC
     *  endpoint (``/evm/{chain}`` or Zero-SDK ``/s/{token}/evm/{chain}``)
     *  with x402 v2 auto-pay and session reuse wired into ``getUrlFunc``.
     */
    static getRequest(chain: HolosolEvmChainInput, options?: HolosolJsonRpcProviderOptions, sessionState?: HolosolX402SessionState): FetchRequest;
    /**
     *  Claims a Zero-SDK funded session from ``POST /x402/claim`` and returns
     *  ready-to-use ``/s/{token}/evm/{chain}`` URLs plus the session token.
     */
    static claimZeroSdkSession(options?: HolosolZeroSdkClaimOptions): Promise<HolosolZeroSdkClaimResult>;
}
//# sourceMappingURL=provider-holosol.d.ts.map