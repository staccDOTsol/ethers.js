import assert from "assert";

import {
    HOLOSOL_EVM_BASE_URL,
    HOLOSOL_EVM_CHAINS,
    HOLOSOL_EVM_CHAIN_BY_ID,
    HOLOSOL_PAYMENT_REQUIRED_HEADER,
    HOLOSOL_PAYMENT_RESPONSE_HEADER,
    HOLOSOL_PAYMENT_SIGNATURE_HEADER,
    HOLOSOL_X402_VERSION,
    HolosolJsonRpcProvider,
    Network,
    claimHolosolZeroSdkSession,
    decodeHolosolBase64Json,
    encodeHolosolBase64Json,
    resolveHolosolEvmChain,
    resolveHolosolEvmUrl,
    selectHolosolPaymentRequirement,
    toUtf8Bytes,
    toUtf8String,
} from "../index.js";

import type {
    FetchGetUrlFunc,
    HolosolEvmChainSlug,
    HolosolPaymentMetrics,
    HolosolPaymentPayload,
    HolosolPaymentRequired,
    HolosolPaymentRequirements,
    HolosolPaymentResponse,
} from "../index.js";


const EXPECTED_CHAINS: ReadonlyArray<readonly [HolosolEvmChainSlug, number, string]> = [
    [ "ethereum", 1, "eip155:1" ],
    [ "base", 8453, "eip155:8453" ],
    [ "arbitrum", 42161, "eip155:42161" ],
    [ "optimism", 10, "eip155:10" ],
    [ "polygon", 137, "eip155:137" ],
    [ "avalanche", 43114, "eip155:43114" ],
    [ "bnb", 56, "eip155:56" ],
    [ "monad", 143, "eip155:143" ],
    [ "sei", 1329, "eip155:1329" ],
    [ "xlayer", 196, "eip155:196" ],
    [ "hyperevm", 999, "eip155:999" ],
    [ "elysium", 99901, "eip155:99901" ],
    [ "robinhood", 4663, "eip155:4663" ],
];

function makeSamplePaymentRequired(resourceUrl: string): HolosolPaymentRequired {
    return {
        x402Version: HOLOSOL_X402_VERSION,
        error: "PAYMENT-SIGNATURE header or funded session token required",
        resource: {
            url: resourceUrl,
            serviceName: "Holosol x402 SuperRPC",
            mimeType: "application/json",
        },
        accepts: [
            {
                scheme: "exact",
                network: "eip155:8453",
                amount: "100",
                asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
                payTo: "0x8A193833B5a78dB53E70e3a4a4f9bbb5975F3FC1",
                maxTimeoutSeconds: 60,
                extra: {
                    facilitator: "https://x402.dexter.cash",
                    symbol: "USDC",
                    decimals: 6,
                },
            },
            {
                scheme: "exact",
                network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
                amount: "100",
                asset: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
                payTo: "EimgziyPcdpPeQArPdAf1FBLh8G4Mtw8payWdEaXn7cv",
                maxTimeoutSeconds: 60,
                extra: {
                    feePayer: "CjNFTjvBhbJJd2B5ePPMHRLx1ELZpa8dwQgGL727eKww",
                    facilitator: "https://facilitator.payai.network",
                    symbol: "USDC",
                    decimals: 6,
                },
            },
            {
                scheme: "exact",
                network: "eip155:1",
                amount: "100",
                asset: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
                payTo: "0x8A193833B5a78dB53E70e3a4a4f9bbb5975F3FC1",
                maxTimeoutSeconds: 60,
                extra: {
                    facilitator: "https://facilitator.ultravioletadao.xyz",
                    symbol: "USDC",
                    decimals: 6,
                },
            },
        ],
    };
}

function makeRpcJsonResponse(id: number | string, result: unknown) {
    return toUtf8Bytes(JSON.stringify({ jsonrpc: "2.0", id, result }));
}

describe("Test HolosolJsonRpcProvider", function() {
    it("resolves all 13 Holosol EVM chains by slug, ID, CAIP-2, hex, alias, and Network", function() {
        assert.strictEqual(Object.keys(HOLOSOL_EVM_CHAINS).length, 13);
        assert.strictEqual(Object.keys(HOLOSOL_EVM_CHAIN_BY_ID).length, 13);

        for (const [ slug, chainId, caip2 ] of EXPECTED_CHAINS) {
            const bySlug = resolveHolosolEvmChain(slug);
            assert.strictEqual(bySlug.slug, slug);
            assert.strictEqual(bySlug.chainId, chainId);
            assert.strictEqual(bySlug.caip2, caip2);

            assert.strictEqual(resolveHolosolEvmChain(chainId).slug, slug);
            assert.strictEqual(resolveHolosolEvmChain(BigInt(chainId)).slug, slug);
            assert.strictEqual(resolveHolosolEvmChain(caip2).slug, slug);
            assert.strictEqual(resolveHolosolEvmChain(`0x${ chainId.toString(16) }`).slug, slug);
            assert.strictEqual(resolveHolosolEvmChain(new Network(slug, chainId)).slug, slug);

            assert.strictEqual(
                resolveHolosolEvmUrl(slug),
                `${ HOLOSOL_EVM_BASE_URL }/evm/${ slug }`
            );
            assert.strictEqual(
                resolveHolosolEvmUrl(slug, { zeroSdkToken: "hs_tok_1" }),
                `${ HOLOSOL_EVM_BASE_URL }/s/hs_tok_1/evm/${ slug }`
            );

            const net = HolosolJsonRpcProvider.getNetwork(slug);
            assert.strictEqual(net.chainId, BigInt(chainId));
            assert.notStrictEqual(net.name, "unknown");
        }

        // Common aliases
        assert.strictEqual(resolveHolosolEvmChain("mainnet").slug, "ethereum");
        assert.strictEqual(resolveHolosolEvmChain("matic").slug, "polygon");
        assert.strictEqual(resolveHolosolEvmChain("bsc").slug, "bnb");
        assert.strictEqual(resolveHolosolEvmChain("4663").slug, "robinhood");

        assert.throws(() => resolveHolosolEvmChain("not-a-holosol-chain"), /unsupported Holosol EVM chain/i);
        assert.throws(() => resolveHolosolEvmChain(9999999), /unsupported Holosol EVM chain ID/i);
    });

    it("encodes and decodes x402 v2 base64 and base64url JSON headers", function() {
        const sample = { x402Version: 2, sessionToken: "hs_abc+1/2", credits: 42 };
        const encoded = encodeHolosolBase64Json(sample);
        assert.deepStrictEqual(decodeHolosolBase64Json(encoded), sample);

        // base64url without padding
        const base64url = encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        assert.deepStrictEqual(decodeHolosolBase64Json(base64url), sample);
    });

    it("selects gasless facilitator requirements and enforces maxAmount", function() {
        const required = makeSamplePaymentRequired("https://holosol.xyz/evm/base");

        const defaultSelected = selectHolosolPaymentRequirement(required);
        assert.strictEqual(defaultSelected.network, "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp");
        assert.strictEqual(defaultSelected.extra?.facilitator, "https://facilitator.payai.network");

        const baseOnly = selectHolosolPaymentRequirement(required, {
            preferredNetworks: [ "eip155:8453" ],
        });
        assert.strictEqual(baseOnly.network, "eip155:8453");

        const noGaslessPref = selectHolosolPaymentRequirement(required, {
            preferGasless: false,
            preferredNetworks: [ "eip155:1", "eip155:8453" ],
        });
        // Ultravioleta is in default preferredFacilitators, Dexter is not
        assert.strictEqual(noGaslessPref.network, "eip155:1");

        assert.throws(() => {
            selectHolosolPaymentRequirement(required, { maxAmount: 50n });
        }, /exceeds configured maxAmount/);

        assert.throws(() => {
            selectHolosolPaymentRequirement({ x402Version: 2, accepts: [ ] });
        }, /contains no accepts entries/);
    });

    it("auto-pays HTTP 402 via x402 v2 and reuses cached sessionToken on subsequent calls", async function() {
        const calls: Array<{ url: string; headers: Record<string, string> }> = [ ];
        const requiredEvents: Array<HolosolPaymentRequirements> = [ ];
        const responseEvents: Array<{ resp: HolosolPaymentResponse; metrics: HolosolPaymentMetrics }> = [ ];
        let payCalls = 0;

        const requiredChallenge = makeSamplePaymentRequired("https://holosol.xyz/evm/base");
        const encodedRequired = encodeHolosolBase64Json(requiredChallenge);
        const paymentReceipt: HolosolPaymentResponse = {
            success: true,
            transaction: "5mockSolanaTxSig",
            network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
            creditsCharged: 2,
            creditsRemaining: 98,
            sessionToken: "hs_session_live_001",
        };
        const encodedReceipt = encodeHolosolBase64Json(paymentReceipt);

        const mockGetUrl: FetchGetUrlFunc = async (req) => {
            calls.push({ url: req.url, headers: { ...req.headers } });
            const rpcReq = JSON.parse(toUtf8String(req.body!));
            const rpcId = Array.isArray(rpcReq) ? rpcReq[0].id : rpcReq.id;

            const sigHeader = req.getHeader(HOLOSOL_PAYMENT_SIGNATURE_HEADER);
            const authHeader = req.getHeader("authorization");

            if (!sigHeader && authHeader !== "Bearer hs_session_live_001") {
                return {
                    statusCode: 402,
                    statusMessage: "Payment Required",
                    headers: {
                        "content-type": "application/json",
                        [HOLOSOL_PAYMENT_REQUIRED_HEADER.toLowerCase()]: encodedRequired,
                    },
                    body: toUtf8Bytes(JSON.stringify(requiredChallenge)),
                };
            }

            if (sigHeader) {
                const decodedSig = decodeHolosolBase64Json<HolosolPaymentPayload>(sigHeader);
                assert.strictEqual(decodedSig.x402Version, 2);
                assert.strictEqual(decodedSig.accepted.network, "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp");
                assert.strictEqual(decodedSig.payload.transaction, "mock-signed-tx");
            }

            const blockHex = authHeader === "Bearer hs_session_live_001" ? "0x102" : "0x101";
            return {
                statusCode: 200,
                statusMessage: "OK",
                headers: {
                    "content-type": "application/json",
                    [HOLOSOL_PAYMENT_RESPONSE_HEADER.toLowerCase()]: encodedReceipt,
                    "x-holosol-exec-us": "812",
                    "x-holosol-actual-credits": "2",
                    "x-holosol-credits-remaining": "98",
                },
                body: makeRpcJsonResponse(rpcId, blockHex),
            };
        };

        const provider = new HolosolJsonRpcProvider("base", {
            appId: "ethers-test",
            getUrlFunc: mockGetUrl,
            cacheTimeout: -1,
            onPaymentRequired: (_req, selected) => { requiredEvents.push(selected); },
            onPaymentResponse: (resp, metrics) => { responseEvents.push({ resp, metrics }); },
            payHandler: async (required, selected) => {
                payCalls += 1;
                return {
                    x402Version: 2,
                    resource: required.resource,
                    accepted: selected,
                    payload: { transaction: "mock-signed-tx" },
                };
            },
        });

        assert.strictEqual(provider.chainInfo.slug, "base");
        assert.strictEqual(provider.chainInfo.chainId, 8453);
        assert.strictEqual(provider.endpointUrl, "https://holosol.xyz/evm/base?app=ethers-test");

        const net = await provider.getNetwork();
        assert.strictEqual(net.chainId, 8453n);

        // Call 1: triggers 402 -> sign -> retry -> 200 + caches sessionToken
        const block1 = await provider.getBlockNumber();
        assert.strictEqual(block1, 0x101);
        assert.strictEqual(payCalls, 1);
        assert.strictEqual(provider.sessionToken, "hs_session_live_001");
        assert.strictEqual(requiredEvents.length, 1);
        assert.strictEqual(responseEvents.length, 1);
        assert.strictEqual(responseEvents[0].metrics.execUs, 812);
        assert.strictEqual(responseEvents[0].metrics.actualCredits, 2);
        assert.strictEqual(responseEvents[0].metrics.creditsRemaining, 98);

        // Call 2: reuses Bearer session token with 0 extra 402s
        const block2 = await provider.getBlockNumber();
        assert.strictEqual(block2, 0x102);
        assert.strictEqual(payCalls, 1);
        assert.strictEqual(calls.length, 3);
        assert.strictEqual(calls[0].url, "https://holosol.xyz/evm/base?app=ethers-test");
        assert.strictEqual(calls[2].headers.authorization, "Bearer hs_session_live_001");

        provider.destroy();
    });

    it("re-authenticates cleanly when a cached session token expires", async function() {
        let payCalls = 0;
        const requiredChallenge = makeSamplePaymentRequired("https://holosol.xyz/evm/arbitrum");
        const encodedRequired = encodeHolosolBase64Json(requiredChallenge);
        const seenAuthOnRetry: Array<string | undefined> = [ ];

        const mockGetUrl: FetchGetUrlFunc = async (req) => {
            const rpcReq = JSON.parse(toUtf8String(req.body!));
            const rpcId = Array.isArray(rpcReq) ? rpcReq[0].id : rpcReq.id;
            const sigHeader = req.getHeader(HOLOSOL_PAYMENT_SIGNATURE_HEADER);

            if (!sigHeader) {
                // Reject stale Bearer token with 402 (body fallback without header to test fallback too)
                return {
                    statusCode: 402,
                    statusMessage: "Payment Required",
                    headers: { "content-type": "application/json" },
                    body: toUtf8Bytes(JSON.stringify(requiredChallenge)),
                };
            }

            seenAuthOnRetry.push(req.getHeader("authorization"));
            return {
                statusCode: 200,
                statusMessage: "OK",
                headers: {
                    "content-type": "application/json",
                    [HOLOSOL_PAYMENT_RESPONSE_HEADER.toLowerCase()]: encodeHolosolBase64Json({
                        success: true,
                        sessionToken: "hs_fresh_token_002",
                    }),
                },
                body: makeRpcJsonResponse(rpcId, "0x2a"),
            };
        };

        // Sanity check unused variable warning prevented
        assert.ok(encodedRequired.length > 0);

        const provider = new HolosolJsonRpcProvider("arbitrum", {
            sessionToken: "hs_expired_token",
            getUrlFunc: mockGetUrl,
            cacheTimeout: -1,
            payHandler: async (required, selected) => {
                payCalls += 1;
                return {
                    x402Version: 2,
                    resource: required.resource,
                    accepted: selected,
                    payload: { signature: "0xreauth" },
                };
            },
        });

        const block = await provider.getBlockNumber();
        assert.strictEqual(block, 0x2a);
        assert.strictEqual(payCalls, 1);
        assert.deepStrictEqual(seenAuthOnRetry, [ undefined ]);
        assert.strictEqual(provider.sessionToken, "hs_fresh_token_002");

        provider.destroy();
    });

    it("supports Zero-SDK /s/{token}/evm/{chain} plain URLs and transparent 402 renewal", async function() {
        const seenUrls: Array<string> = [ ];
        const seenHeaders: Array<Record<string, string>> = [ ];
        const challenge = makeSamplePaymentRequired("https://holosol.xyz/evm/robinhood");
        let payCalls = 0;

        const mockGetUrl: FetchGetUrlFunc = async (req) => {
            seenUrls.push(req.url);
            seenHeaders.push({ ...req.headers });
            const rpcReq = JSON.parse(toUtf8String(req.body!));
            const rpcId = Array.isArray(rpcReq) ? rpcReq[0].id : rpcReq.id;

            if (req.url.includes("/s/hs_zero_valid/evm/robinhood")) {
                return {
                    statusCode: 200,
                    statusMessage: "OK",
                    headers: { "content-type": "application/json" },
                    body: makeRpcJsonResponse(rpcId, "0x1237"),
                };
            }

            if (req.url.includes("/s/hs_zero_expired/evm/robinhood")) {
                return {
                    statusCode: 402,
                    statusMessage: "Payment Required",
                    headers: {
                        "content-type": "application/json",
                        [HOLOSOL_PAYMENT_REQUIRED_HEADER.toLowerCase()]: encodeHolosolBase64Json(challenge),
                    },
                    body: toUtf8Bytes(JSON.stringify(challenge)),
                };
            }

            if (req.getHeader(HOLOSOL_PAYMENT_SIGNATURE_HEADER)) {
                return {
                    statusCode: 200,
                    statusMessage: "OK",
                    headers: {
                        "content-type": "application/json",
                        [HOLOSOL_PAYMENT_RESPONSE_HEADER.toLowerCase()]: encodeHolosolBase64Json({
                            success: true,
                            sessionToken: "hs_zero_renewed",
                        }),
                    },
                    body: makeRpcJsonResponse(rpcId, "0x555"),
                };
            }

            if (req.url.includes("/s/hs_zero_renewed/evm/robinhood")) {
                return {
                    statusCode: 200,
                    statusMessage: "OK",
                    headers: { "content-type": "application/json" },
                    body: makeRpcJsonResponse(rpcId, "0x556"),
                };
            }

            return {
                statusCode: 404,
                statusMessage: "Not Found",
                headers: { "content-type": "application/json" },
                body: toUtf8Bytes("{}"),
            };
        };

        // 1. Plain Zero-SDK URL without any payHandler or Bearer header
        const zeroProvider = new HolosolJsonRpcProvider(4663, {
            zeroSdkToken: "hs_zero_valid",
            appId: "rh-app",
            getUrlFunc: mockGetUrl,
            cacheTimeout: -1,
        });

        assert.strictEqual(zeroProvider.chainInfo.slug, "robinhood");
        assert.strictEqual(
            zeroProvider.endpointUrl,
            "https://holosol.xyz/s/hs_zero_valid/evm/robinhood?app=rh-app"
        );
        const chainIdHex = await zeroProvider.send("eth_chainId", [ ]);
        assert.strictEqual(chainIdHex, "0x1237");
        assert.strictEqual(seenUrls[0], "https://holosol.xyz/s/hs_zero_valid/evm/robinhood?app=rh-app");
        assert.strictEqual(seenHeaders[0].authorization, undefined);
        assert.strictEqual(seenHeaders[0]["payment-signature"], undefined);
        zeroProvider.destroy();

        // 2. Expired Zero-SDK URL falls back to /evm/robinhood + PAYMENT-SIGNATURE, then upgrades to /s/{newToken}/evm/robinhood
        const renewProvider = new HolosolJsonRpcProvider("robinhood", {
            zeroSdkToken: "hs_zero_expired",
            getUrlFunc: mockGetUrl,
            cacheTimeout: -1,
            payHandler: async (required, selected) => {
                payCalls += 1;
                return {
                    x402Version: 2,
                    resource: required.resource,
                    accepted: selected,
                    payload: { tx: "renewed" },
                };
            },
        });

        const b1 = await renewProvider.getBlockNumber();
        assert.strictEqual(b1, 0x555);
        assert.strictEqual(payCalls, 1);
        assert.strictEqual(renewProvider.sessionToken, "hs_zero_renewed");
        assert.strictEqual(seenUrls[1], "https://holosol.xyz/s/hs_zero_expired/evm/robinhood");
        assert.strictEqual(seenUrls[2], "https://holosol.xyz/evm/robinhood");

        const b2 = await renewProvider.getBlockNumber();
        assert.strictEqual(b2, 0x556);
        assert.strictEqual(payCalls, 1);
        assert.strictEqual(seenUrls[3], "https://holosol.xyz/s/hs_zero_renewed/evm/robinhood");
        renewProvider.destroy();
    });

    it("claims a Zero-SDK session via POST /x402/claim and builds all 13 EVM URLs", async function() {
        const challenge = makeSamplePaymentRequired("https://holosol.xyz/x402/claim");
        let claimAttempts = 0;

        const mockGetUrl: FetchGetUrlFunc = async (req) => {
            claimAttempts += 1;
            assert.strictEqual(req.url, "https://holosol.xyz/x402/claim?app=cli");
            assert.strictEqual(req.method, "POST");

            if (!req.getHeader(HOLOSOL_PAYMENT_SIGNATURE_HEADER)) {
                return {
                    statusCode: 402,
                    statusMessage: "Payment Required",
                    headers: {
                        "content-type": "application/json",
                        [HOLOSOL_PAYMENT_REQUIRED_HEADER.toLowerCase()]: encodeHolosolBase64Json(challenge),
                    },
                    body: toUtf8Bytes(JSON.stringify(challenge)),
                };
            }

            return {
                statusCode: 200,
                statusMessage: "OK",
                headers: { "content-type": "application/json" },
                body: toUtf8Bytes(JSON.stringify({
                    sessionToken: "hs_claimed_xyz",
                    credits: 10000,
                })),
            };
        };

        const claimed = await claimHolosolZeroSdkSession({
            appId: "cli",
            getUrlFunc: mockGetUrl,
            payHandler: async (required, selected) => ({
                x402Version: 2,
                resource: required.resource,
                accepted: selected,
                payload: { tx: "claim-payment" },
            }),
        });

        assert.strictEqual(claimAttempts, 2);
        assert.strictEqual(claimed.sessionToken, "hs_claimed_xyz");
        assert.strictEqual(claimed.solanaUrl, "https://holosol.xyz/s/hs_claimed_xyz/rpc?app=cli");
        assert.strictEqual(Object.keys(claimed.evmUrls).length, 13);
        assert.strictEqual(
            claimed.evmUrls.robinhood,
            "https://holosol.xyz/s/hs_claimed_xyz/evm/robinhood?app=cli"
        );
        assert.strictEqual(
            claimed.evmUrls.base,
            "https://holosol.xyz/s/hs_claimed_xyz/evm/base?app=cli"
        );
    });

    it("rejects overpriced 402 challenges before invoking payHandler and supports _getProvider", async function() {
        let payCalled = false;
        const expensive = makeSamplePaymentRequired("https://holosol.xyz/evm/monad");

        const mockGetUrl: FetchGetUrlFunc = async () => ({
            statusCode: 402,
            statusMessage: "Payment Required",
            headers: {
                "content-type": "application/json",
                [HOLOSOL_PAYMENT_REQUIRED_HEADER.toLowerCase()]: encodeHolosolBase64Json(expensive),
            },
            body: toUtf8Bytes(JSON.stringify(expensive)),
        });

        const provider = new HolosolJsonRpcProvider("monad", {
            maxAmount: 10n,
            getUrlFunc: mockGetUrl,
            cacheTimeout: -1,
            payHandler: async (required, selected) => {
                payCalled = true;
                return { x402Version: 2, resource: required.resource, accepted: selected, payload: { } };
            },
        });

        await assert.rejects(() => provider.getBlockNumber(), /exceeds configured maxAmount/);
        assert.strictEqual(payCalled, false);

        const l1 = provider._getProvider(1);
        assert.ok(l1 instanceof HolosolJsonRpcProvider);
        assert.strictEqual((l1 as HolosolJsonRpcProvider).chainInfo.slug, "ethereum");

        l1.destroy();
        provider.destroy();
    });
});
