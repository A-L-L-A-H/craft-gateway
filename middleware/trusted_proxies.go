package middleware

import (
	"log"
	"os"

	"github.com/A-L-L-A-H/craft-gateway/common"
	"github.com/gin-gonic/gin"
)

func ConfigureTrustedProxies(engine *gin.Engine) error {
	trustedProxies, usedDefaults, err := common.ResolveTrustedProxies(os.Getenv("TRUSTED_PROXIES"))
	if err != nil {
		return err
	}
	if usedDefaults {
		log.Print(common.LogText("WARNING: TRUSTED_PROXIES is unset or blank; trusting loopback, RFC 1918, and IPv6 ULA proxy addresses for compatibility. Set TRUSTED_PROXIES=none to trust no proxies, or configure explicit proxy IPs/CIDRs to replace these defaults."))
	}
	// The session cookie guard needs the same list in prefix form, so it can
	// tell whether a forwarded scheme came from the proxy or from a client.
	prefixes, err := common.ResolveTrustedProxyPrefixes(trustedProxies)
	if err != nil {
		return err
	}
	common.TrustedProxyCIDRs = prefixes
	return common.ConfigureTrustedProxies(engine, trustedProxies)
}
