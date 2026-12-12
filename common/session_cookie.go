package common

import (
	"fmt"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"os"
	"strings"
)

// NormalizeOrigin validates and canonicalizes a browser origin. Only an exact
// scheme/host/effective-port match is meaningful; paths and wildcards are not
// accepted for authentication cookie endpoints.
func NormalizeOrigin(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" || raw == "null" || strings.ContainsAny(raw, "\r\n") {
		return "", fmt.Errorf("origin is empty or invalid")
	}
	parsedURL, err := url.Parse(raw)
	if err != nil {
		return "", fmt.Errorf("invalid origin: %w", err)
	}
	if parsedURL.Scheme != "http" && parsedURL.Scheme != "https" {
		return "", fmt.Errorf("origin scheme must be http or https")
	}
	if parsedURL.Host == "" || parsedURL.User != nil || parsedURL.RawQuery != "" || parsedURL.Fragment != "" || (parsedURL.Path != "" && parsedURL.Path != "/") {
		return "", fmt.Errorf("origin must contain only scheme and host")
	}
	hostname := strings.ToLower(parsedURL.Hostname())
	if hostname == "" || strings.Contains(hostname, "*") {
		return "", fmt.Errorf("origin host is empty")
	}
	port := parsedURL.Port()
	normalizedHost := hostname
	if strings.Contains(hostname, ":") {
		normalizedHost = "[" + hostname + "]"
	}
	if port == "" || (parsedURL.Scheme == "http" && port == "80") || (parsedURL.Scheme == "https" && port == "443") {
		return parsedURL.Scheme + "://" + normalizedHost, nil
	}
	return parsedURL.Scheme + "://" + net.JoinHostPort(hostname, port), nil
}

// SessionCookieAuto is the third accepted value of SESSION_COOKIE_SECURE. In
// this mode the transport scheme is decided per request instead of globally:
// a request counts as secure when the connection itself is TLS, or when it
// arrives from a trusted proxy that reports https. That is what a reverse
// proxy terminating TLS looks like from the application's side, so the
// deployment does not have to name its own public origin to enable the guard.
const SessionCookieAuto = "auto"

// SessionCookieAutoMode reports whether SESSION_COOKIE_SECURE=auto is active.
var SessionCookieAutoMode = false

// TrustedProxyCIDRs holds the networks the reverse proxy is allowed to speak
// for. A forwarded scheme is only believed when the request really came from
// one of them, so a client cannot claim https on a plain HTTP connection.
var TrustedProxyCIDRs []netip.Prefix

// RequestScheme reports the transport scheme of a request as the browser sees
// it. Direct TLS is https. Behind a reverse proxy that terminates TLS the
// application only sees plain HTTP, so the proxy reports the original scheme in
// X-Forwarded-Proto; that header is believed only when the immediate peer is
// a trusted proxy, otherwise a client could claim https for itself.
func RequestScheme(request *http.Request) string {
	if request == nil {
		return "http"
	}
	if request.TLS != nil {
		return "https"
	}
	if !IsTrustedProxyRequest(request) {
		return "http"
	}
	forwarded := strings.TrimSpace(request.Header.Get("X-Forwarded-Proto"))
	if forwarded == "" {
		return "http"
	}
	// The left-most entry is the original client scheme.
	scheme, _, _ := strings.Cut(forwarded, ",")
	scheme = strings.ToLower(strings.TrimSpace(scheme))
	if scheme == "https" {
		return "https"
	}
	return "http"
}

// IsTrustedProxyRequest reports whether the request arrived from a proxy the
// deployment trusts to speak for the client.
func IsTrustedProxyRequest(request *http.Request) bool {
	if request == nil || len(TrustedProxyCIDRs) == 0 {
		return false
	}
	host, _, err := net.SplitHostPort(request.RemoteAddr)
	if err != nil {
		host = request.RemoteAddr
	}
	address, err := netip.ParseAddr(strings.TrimSpace(host))
	if err != nil {
		return false
	}
	address = address.Unmap()
	for _, prefix := range TrustedProxyCIDRs {
		if prefix.Contains(address) {
			return true
		}
	}
	return false
}

// IsSecureRequest reports whether the request reached the browser over a
// secure transport, taking the trusted proxy scheme into account.
func IsSecureRequest(request *http.Request) bool {
	return RequestScheme(request) == "https"
}

// InitSessionCookieSettings reads the cookie settings from the environment.
func InitSessionCookieSettings() error {
	secureRaw := strings.TrimSpace(os.Getenv("SESSION_COOKIE_SECURE"))
	trustedURLsRaw := strings.TrimSpace(os.Getenv("SESSION_COOKIE_TRUSTED_URL"))

	SessionCookieSecure = false
	SessionCookieTrustedURLs = nil
	SessionCookieAutoMode = false

	if secureRaw == "" || strings.EqualFold(secureRaw, "false") {
		if trustedURLsRaw != "" {
			return fmt.Errorf("SESSION_COOKIE_TRUSTED_URL requires SESSION_COOKIE_SECURE=true")
		}
		return nil
	}

	if strings.EqualFold(secureRaw, SessionCookieAuto) {
		// Auto mode derives the scheme from the request, so an explicit
		// trusted origin list is optional: it only widens the set of origins
		// accepted besides the one the request itself was addressed to.
		if trustedURLsRaw != "" {
			if err := appendTrustedURLs(trustedURLsRaw); err != nil {
				return err
			}
		}
		SessionCookieAutoMode = true
		return nil
	}

	if !strings.EqualFold(secureRaw, "true") {
		return fmt.Errorf("SESSION_COOKIE_SECURE must be true, false or auto")
	}

	if trustedURLsRaw == "" {
		return fmt.Errorf("SESSION_COOKIE_SECURE=true requires SESSION_COOKIE_TRUSTED_URL")
	}

	if err := appendTrustedURLs(trustedURLsRaw); err != nil {
		return err
	}

	SessionCookieSecure = true
	return nil
}

// appendTrustedURLs parses a comma separated origin list into the normalized
// set of origins that may authenticate a cookie request.
func appendTrustedURLs(trustedURLsRaw string) error {
	trustedURLs := strings.SplitSeq(trustedURLsRaw, ",")
	for trustedURL := range trustedURLs {
		trustedURL = strings.TrimSpace(trustedURL)
		if trustedURL == "" {
			return fmt.Errorf("SESSION_COOKIE_TRUSTED_URL contains an empty URL")
		}
		normalizedOrigin, err := NormalizeOrigin(trustedURL)
		if err != nil {
			return fmt.Errorf("invalid SESSION_COOKIE_TRUSTED_URL: %w", err)
		}
		if !strings.HasPrefix(normalizedOrigin, "https://") {
			return fmt.Errorf("SESSION_COOKIE_TRUSTED_URL must contain only https URLs with hosts")
		}
		SessionCookieTrustedURLs = append(SessionCookieTrustedURLs, normalizedOrigin)
	}
	return nil
}
