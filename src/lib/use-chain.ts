import { useParams, useRouterState } from "@tanstack/react-router";
import {
  CHAINS,
  TXC,
  UTXO_CHAINS,
  chainFromPath,
  isUtxoChainId,
  type ChainId,
  type ChainMeta,
  type UtxoChainMeta,
} from "./chains";

/** The chain the current URL belongs to, or null on ecosystem-wide pages. */
export function useChainId(): ChainId | null {
  return useRouterState({ select: (s) => chainFromPath(s.location.pathname) });
}

export function useChain(): ChainMeta | null {
  const id = useChainId();
  return id ? CHAINS[id] : null;
}

/** Registry entry for a `/$chain/...` route param. The layout route rejects unknown chains. */
export function utxoChain(param: string | undefined): UtxoChainMeta {
  return isUtxoChainId(param) ? UTXO_CHAINS[param] : TXC;
}

/** Inside `/$chain/...` pages: the UTXO chain being viewed. */
export function useUtxoChain(): UtxoChainMeta {
  const { chain } = useParams({ strict: false }) as { chain?: string };
  return utxoChain(chain);
}
