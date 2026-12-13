"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const tslib_1 = require("tslib");
const assert_1 = tslib_1.__importDefault(require("assert"));
const index_js_1 = require("../index.js");
const EXPECTED_CHAINS = [
    ["ethereum", 1, "eip155:1"],
    ["base", 8453, "eip155:8453"],
    ["arbitrum", 42161, "eip155:42161"],
    ["optimism", 10, "eip155:10"],
    ["polygon", 137, "eip155:137"],
    ["avalanche", 43114, "eip155:43114"],
    ["bnb", 56, "eip155:56"],
    ["monad", 143, "eip155:143"],
    ["sei", 1329, "eip155:1329"],
    ["xlayer", 196, "eip155:196"],
    ["hyperevm", 999, "eip155:999"],
    ["elysium", 99901, "eip155:99901"],
    ["robinhood", 4663, "eip155:4663"],
];
function makeSamplePaymentRequired(resourceUrl) {
    return {
        x402Version: index_js_1.HOLOSOL_X402_VERSION,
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
function makeRpcJsonResponse(id, result) {
    return (0, index_js_1.toUtf8Bytes)(JSON.stringify({ jsonrpc: "2.0", id, result }));
}
describe("Test HolosolJsonRpcProvider", function () {
    it("resolves all 13 Holosol EVM chains by slug, ID, CAIP-2, hex, alias, and Network", function () {
        assert_1.default.strictEqual(Object.keys(index_js_1.HOLOSOL_EVM_CHAINS).length, 13);
        assert_1.default.strictEqual(Object.keys(index_js_1.HOLOSOL_EVM_CHAIN_BY_ID).length, 13);
        for (const [slug, chainId, caip2] of EXPECTED_CHAINS) {
            const bySlug = (0, index_js_1.resolveHolosolEvmChain)(slug);
            assert_1.default.strictEqual(bySlug.slug, slug);
            assert_1.default.strictEqual(bySlug.chainId, chainId);
            assert_1.default.strictEqual(bySlug.caip2, caip2);
            assert_1.default.strictEqual((0, index_js_1.resolveHolosolEvmChain)(chainId).slug, slug);
            assert_1.default.strictEqual((0, index_js_1.resolveHolosolEvmChain)(BigInt(chainId)).slug, slug);
            assert_1.default.strictEqual((0, index_js_1.resolveHolosolEvmChain)(caip2).slug, slug);
            assert_1.default.strictEqual((0, index_js_1.resolveHolosolEvmChain)(`0x${chainId.toString(16)}`).slug, slug);
            assert_1.default.strictEqual((0, index_js_1.resolveHolosolEvmChain)(new index_js_1.Network(slug, chainId)).slug, slug);
            assert_1.default.strictEqual((0, index_js_1.resolveHolosolEvmUrl)(slug), `${index_js_1.HOLOSOL_EVM_BASE_URL}/evm/${slug}`);
            assert_1.default.strictEqual((0, index_js_1.resolveHolosolEvmUrl)(slug, { zeroSdkToken: "hs_tok_1" }), `${index_js_1.HOLOSOL_EVM_BASE_URL}/s/hs_tok_1/evm/${slug}`);
            const net = index_js_1.HolosolJsonRpcProvider.getNetwork(slug);
            assert_1.default.strictEqual(net.chainId, BigInt(chainId));
            assert_1.default.notStrictEqual(net.name, "unknown");
        }
        // Common aliases
        assert_1.default.strictEqual((0, index_js_1.resolveHolosolEvmChain)("mainnet").slug, "ethereum");
        assert_1.default.strictEqual((0, index_js_1.resolveHolosolEvmChain)("matic").slug, "polygon");
        assert_1.default.strictEqual((0, index_js_1.resolveHolosolEvmChain)("bsc").slug, "bnb");
        assert_1.default.strictEqual((0, index_js_1.resolveHolosolEvmChain)("4663").slug, "robinhood");
        assert_1.default.throws(() => (0, index_js_1.resolveHolosolEvmChain)("not-a-holosol-chain"), /unsupported Holosol EVM chain/i);
        assert_1.default.throws(() => (0, index_js_1.resolveHolosolEvmChain)(9999999), /unsupported Holosol EVM chain ID/i);
    });
    it("encodes and decodes x402 v2 base64 and base64url JSON headers", function () {
        const sample = { x402Version: 2, sessionToken: "hs_abc+1/2", credits: 42 };
        const encoded = (0, index_js_1.encodeHolosolBase64Json)(sample);
        assert_1.default.deepStrictEqual((0, index_js_1.decodeHolosolBase64Json)(encoded), sample);
        // base64url without padding
        const base64url = encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        assert_1.default.deepStrictEqual((0, index_js_1.decodeHolosolBase64Json)(base64url), sample);
    });
    it("selects gasless facilitator requirements and enforces maxAmount", function () {
        const required = makeSamplePaymentRequired("https://holosol.xyz/evm/base");
        const defaultSelected = (0, index_js_1.selectHolosolPaymentRequirement)(required);
        assert_1.default.strictEqual(defaultSelected.network, "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp");
        assert_1.default.strictEqual(defaultSelected.extra?.facilitator, "https://facilitator.payai.network");
        const baseOnly = (0, index_js_1.selectHolosolPaymentRequirement)(required, {
            preferredNetworks: ["eip155:8453"],
        });
        assert_1.default.strictEqual(baseOnly.network, "eip155:8453");
        const noGaslessPref = (0, index_js_1.selectHolosolPaymentRequirement)(required, {
            preferGasless: false,
            preferredNetworks: ["eip155:1", "eip155:8453"],
        });
        // Ultravioleta is in default preferredFacilitators, Dexter is not
        assert_1.default.strictEqual(noGaslessPref.network, "eip155:1");
        assert_1.default.throws(() => {
            (0, index_js_1.selectHolosolPaymentRequirement)(required, { maxAmount: 50n });
        }, /exceeds configured maxAmount/);
        assert_1.default.throws(() => {
            (0, index_js_1.selectHolosolPaymentRequirement)({ x402Version: 2, accepts: [] });
        }, /contains no accepts entries/);
    });
    it("auto-pays HTTP 402 via x402 v2 and reuses cached sessionToken on subsequent calls", async function () {
        const calls = [];
        const requiredEvents = [];
        const responseEvents = [];
        let payCalls = 0;
        const requiredChallenge = makeSamplePaymentRequired("https://holosol.xyz/evm/base");
        const encodedRequired = (0, index_js_1.encodeHolosolBase64Json)(requiredChallenge);
        const paymentReceipt = {
            success: true,
            transaction: "5mockSolanaTxSig",
            network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
            creditsCharged: 2,
            creditsRemaining: 98,
            sessionToken: "hs_session_live_001",
        };
        const encodedReceipt = (0, index_js_1.encodeHolosolBase64Json)(paymentReceipt);
        const mockGetUrl = async (req) => {
            calls.push({ url: req.url, headers: { ...req.headers } });
            const rpcReq = JSON.parse((0, index_js_1.toUtf8String)(req.body));
            const rpcId = Array.isArray(rpcReq) ? rpcReq[0].id : rpcReq.id;
            const sigHeader = req.getHeader(index_js_1.HOLOSOL_PAYMENT_SIGNATURE_HEADER);
            const authHeader = req.getHeader("authorization");
            if (!sigHeader && authHeader !== "Bearer hs_session_live_001") {
                return {
                    statusCode: 402,
                    statusMessage: "Payment Required",
                    headers: {
                        "content-type": "application/json",
                        [index_js_1.HOLOSOL_PAYMENT_REQUIRED_HEADER.toLowerCase()]: encodedRequired,
                    },
                    body: (0, index_js_1.toUtf8Bytes)(JSON.stringify(requiredChallenge)),
                };
            }
            if (sigHeader) {
                const decodedSig = (0, index_js_1.decodeHolosolBase64Json)(sigHeader);
                assert_1.default.strictEqual(decodedSig.x402Version, 2);
                assert_1.default.strictEqual(decodedSig.accepted.network, "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp");
                assert_1.default.strictEqual(decodedSig.payload.transaction, "mock-signed-tx");
            }
            const blockHex = authHeader === "Bearer hs_session_live_001" ? "0x102" : "0x101";
            return {
                statusCode: 200,
                statusMessage: "OK",
                headers: {
                    "content-type": "application/json",
                    [index_js_1.HOLOSOL_PAYMENT_RESPONSE_HEADER.toLowerCase()]: encodedReceipt,
                    "x-holosol-exec-us": "812",
                    "x-holosol-actual-credits": "2",
                    "x-holosol-credits-remaining": "98",
                },
                body: makeRpcJsonResponse(rpcId, blockHex),
            };
        };
        const provider = new index_js_1.HolosolJsonRpcProvider("base", {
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
        assert_1.default.strictEqual(provider.chainInfo.slug, "base");
        assert_1.default.strictEqual(provider.chainInfo.chainId, 8453);
        assert_1.default.strictEqual(provider.endpointUrl, "https://holosol.xyz/evm/base?app=ethers-test");
        const net = await provider.getNetwork();
        assert_1.default.strictEqual(net.chainId, 8453n);
        // Call 1: triggers 402 -> sign -> retry -> 200 + caches sessionToken
        const block1 = await provider.getBlockNumber();
        assert_1.default.strictEqual(block1, 0x101);
        assert_1.default.strictEqual(payCalls, 1);
        assert_1.default.strictEqual(provider.sessionToken, "hs_session_live_001");
        assert_1.default.strictEqual(requiredEvents.length, 1);
        assert_1.default.strictEqual(responseEvents.length, 1);
        assert_1.default.strictEqual(responseEvents[0].metrics.execUs, 812);
        assert_1.default.strictEqual(responseEvents[0].metrics.actualCredits, 2);
        assert_1.default.strictEqual(responseEvents[0].metrics.creditsRemaining, 98);
        // Call 2: reuses Bearer session token with 0 extra 402s
        const block2 = await provider.getBlockNumber();
        assert_1.default.strictEqual(block2, 0x102);
        assert_1.default.strictEqual(payCalls, 1);
        assert_1.default.strictEqual(calls.length, 3);
        assert_1.default.strictEqual(calls[0].url, "https://holosol.xyz/evm/base?app=ethers-test");
        assert_1.default.strictEqual(calls[2].headers.authorization, "Bearer hs_session_live_001");
        provider.destroy();
    });
    it("re-authenticates cleanly when a cached session token expires", async function () {
        let payCalls = 0;
        const requiredChallenge = makeSamplePaymentRequired("https://holosol.xyz/evm/arbitrum");
        const encodedRequired = (0, index_js_1.encodeHolosolBase64Json)(requiredChallenge);
        const seenAuthOnRetry = [];
        const mockGetUrl = async (req) => {
            const rpcReq = JSON.parse((0, index_js_1.toUtf8String)(req.body));
            const rpcId = Array.isArray(rpcReq) ? rpcReq[0].id : rpcReq.id;
            const sigHeader = req.getHeader(index_js_1.HOLOSOL_PAYMENT_SIGNATURE_HEADER);
            if (!sigHeader) {
                // Reject stale Bearer token with 402 (body fallback without header to test fallback too)
                return {
                    statusCode: 402,
                    statusMessage: "Payment Required",
                    headers: { "content-type": "application/json" },
                    body: (0, index_js_1.toUtf8Bytes)(JSON.stringify(requiredChallenge)),
                };
            }
            seenAuthOnRetry.push(req.getHeader("authorization"));
            return {
                statusCode: 200,
                statusMessage: "OK",
                headers: {
                    "content-type": "application/json",
                    [index_js_1.HOLOSOL_PAYMENT_RESPONSE_HEADER.toLowerCase()]: (0, index_js_1.encodeHolosolBase64Json)({
                        success: true,
                        sessionToken: "hs_fresh_token_002",
                    }),
                },
                body: makeRpcJsonResponse(rpcId, "0x2a"),
            };
        };
        // Sanity check unused variable warning prevented
        assert_1.default.ok(encodedRequired.length > 0);
        const provider = new index_js_1.HolosolJsonRpcProvider("arbitrum", {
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
        assert_1.default.strictEqual(block, 0x2a);
        assert_1.default.strictEqual(payCalls, 1);
        assert_1.default.deepStrictEqual(seenAuthOnRetry, [undefined]);
        assert_1.default.strictEqual(provider.sessionToken, "hs_fresh_token_002");
        provider.destroy();
    });
    it("supports Zero-SDK /s/{token}/evm/{chain} plain URLs and transparent 402 renewal", async function () {
        const seenUrls = [];
        const seenHeaders = [];
        const challenge = makeSamplePaymentRequired("https://holosol.xyz/evm/robinhood");
        let payCalls = 0;
        const mockGetUrl = async (req) => {
            seenUrls.push(req.url);
            seenHeaders.push({ ...req.headers });
            const rpcReq = JSON.parse((0, index_js_1.toUtf8String)(req.body));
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
                        [index_js_1.HOLOSOL_PAYMENT_REQUIRED_HEADER.toLowerCase()]: (0, index_js_1.encodeHolosolBase64Json)(challenge),
                    },
                    body: (0, index_js_1.toUtf8Bytes)(JSON.stringify(challenge)),
                };
            }
            if (req.getHeader(index_js_1.HOLOSOL_PAYMENT_SIGNATURE_HEADER)) {
                return {
                    statusCode: 200,
                    statusMessage: "OK",
                    headers: {
                        "content-type": "application/json",
                        [index_js_1.HOLOSOL_PAYMENT_RESPONSE_HEADER.toLowerCase()]: (0, index_js_1.encodeHolosolBase64Json)({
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
                body: (0, index_js_1.toUtf8Bytes)("{}"),
            };
        };
        // 1. Plain Zero-SDK URL without any payHandler or Bearer header
        const zeroProvider = new index_js_1.HolosolJsonRpcProvider(4663, {
            zeroSdkToken: "hs_zero_valid",
            appId: "rh-app",
            getUrlFunc: mockGetUrl,
            cacheTimeout: -1,
        });
        assert_1.default.strictEqual(zeroProvider.chainInfo.slug, "robinhood");
        assert_1.default.strictEqual(zeroProvider.endpointUrl, "https://holosol.xyz/s/hs_zero_valid/evm/robinhood?app=rh-app");
        const chainIdHex = await zeroProvider.send("eth_chainId", []);
        assert_1.default.strictEqual(chainIdHex, "0x1237");
        assert_1.default.strictEqual(seenUrls[0], "https://holosol.xyz/s/hs_zero_valid/evm/robinhood?app=rh-app");
        assert_1.default.strictEqual(seenHeaders[0].authorization, undefined);
        assert_1.default.strictEqual(seenHeaders[0]["payment-signature"], undefined);
        zeroProvider.destroy();
        // 2. Expired Zero-SDK URL falls back to /evm/robinhood + PAYMENT-SIGNATURE, then upgrades to /s/{newToken}/evm/robinhood
        const renewProvider = new index_js_1.HolosolJsonRpcProvider("robinhood", {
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
        assert_1.default.strictEqual(b1, 0x555);
        assert_1.default.strictEqual(payCalls, 1);
        assert_1.default.strictEqual(renewProvider.sessionToken, "hs_zero_renewed");
        assert_1.default.strictEqual(seenUrls[1], "https://holosol.xyz/s/hs_zero_expired/evm/robinhood");
        assert_1.default.strictEqual(seenUrls[2], "https://holosol.xyz/evm/robinhood");
        const b2 = await renewProvider.getBlockNumber();
        assert_1.default.strictEqual(b2, 0x556);
        assert_1.default.strictEqual(payCalls, 1);
        assert_1.default.strictEqual(seenUrls[3], "https://holosol.xyz/s/hs_zero_renewed/evm/robinhood");
        renewProvider.destroy();
    });
    it("claims a Zero-SDK session via POST /x402/claim and builds all 13 EVM URLs", async function () {
        const challenge = makeSamplePaymentRequired("https://holosol.xyz/x402/claim");
        let claimAttempts = 0;
        const mockGetUrl = async (req) => {
            claimAttempts += 1;
            assert_1.default.strictEqual(req.url, "https://holosol.xyz/x402/claim?app=cli");
            assert_1.default.strictEqual(req.method, "POST");
            if (!req.getHeader(index_js_1.HOLOSOL_PAYMENT_SIGNATURE_HEADER)) {
                return {
                    statusCode: 402,
                    statusMessage: "Payment Required",
                    headers: {
                        "content-type": "application/json",
                        [index_js_1.HOLOSOL_PAYMENT_REQUIRED_HEADER.toLowerCase()]: (0, index_js_1.encodeHolosolBase64Json)(challenge),
                    },
                    body: (0, index_js_1.toUtf8Bytes)(JSON.stringify(challenge)),
                };
            }
            return {
                statusCode: 200,
                statusMessage: "OK",
                headers: { "content-type": "application/json" },
                body: (0, index_js_1.toUtf8Bytes)(JSON.stringify({
                    sessionToken: "hs_claimed_xyz",
                    credits: 10000,
                })),
            };
        };
        const claimed = await (0, index_js_1.claimHolosolZeroSdkSession)({
            appId: "cli",
            getUrlFunc: mockGetUrl,
            payHandler: async (required, selected) => ({
                x402Version: 2,
                resource: required.resource,
                accepted: selected,
                payload: { tx: "claim-payment" },
            }),
        });
        assert_1.default.strictEqual(claimAttempts, 2);
        assert_1.default.strictEqual(claimed.sessionToken, "hs_claimed_xyz");
        assert_1.default.strictEqual(claimed.solanaUrl, "https://holosol.xyz/s/hs_claimed_xyz/rpc?app=cli");
        assert_1.default.strictEqual(Object.keys(claimed.evmUrls).length, 13);
        assert_1.default.strictEqual(claimed.evmUrls.robinhood, "https://holosol.xyz/s/hs_claimed_xyz/evm/robinhood?app=cli");
        assert_1.default.strictEqual(claimed.evmUrls.base, "https://holosol.xyz/s/hs_claimed_xyz/evm/base?app=cli");
    });
    it("rejects overpriced 402 challenges before invoking payHandler and supports _getProvider", async function () {
        let payCalled = false;
        const expensive = makeSamplePaymentRequired("https://holosol.xyz/evm/monad");
        const mockGetUrl = async () => ({
            statusCode: 402,
            statusMessage: "Payment Required",
            headers: {
                "content-type": "application/json",
                [index_js_1.HOLOSOL_PAYMENT_REQUIRED_HEADER.toLowerCase()]: (0, index_js_1.encodeHolosolBase64Json)(expensive),
            },
            body: (0, index_js_1.toUtf8Bytes)(JSON.stringify(expensive)),
        });
        const provider = new index_js_1.HolosolJsonRpcProvider("monad", {
            maxAmount: 10n,
            getUrlFunc: mockGetUrl,
            cacheTimeout: -1,
            payHandler: async (required, selected) => {
                payCalled = true;
                return { x402Version: 2, resource: required.resource, accepted: selected, payload: {} };
            },
        });
        await assert_1.default.rejects(() => provider.getBlockNumber(), /exceeds configured maxAmount/);
        assert_1.default.strictEqual(payCalled, false);
        const l1 = provider._getProvider(1);
        assert_1.default.ok(l1 instanceof index_js_1.HolosolJsonRpcProvider);
        assert_1.default.strictEqual(l1.chainInfo.slug, "ethereum");
        l1.destroy();
        provider.destroy();
    });
});
//# sourceMappingURL=test-providers-holosol.js.map