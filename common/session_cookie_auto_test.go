package common

import (
	"net/http"
	"net/http/httptest"
	"net/netip"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestInitSessionCookieSettingsAcceptsAutoMode(t *testing.T) {
	t.Setenv("SESSION_COOKIE_SECURE", "auto")
	t.Setenv("SESSION_COOKIE_TRUSTED_URL", "")

	require.NoError(t, InitSessionCookieSettings())
	assert.True(t, SessionCookieAutoMode)
	assert.False(t, SessionCookieSecure)
	assert.Empty(t, SessionCookieTrustedURLs)
}

func TestInitSessionCookieSettingsAutoModeAcceptsTrustedURLs(t *testing.T) {
	t.Setenv("SESSION_COOKIE_SECURE", "auto")
	t.Setenv("SESSION_COOKIE_TRUSTED_URL", "https://panel.example.com")

	require.NoError(t, InitSessionCookieSettings())
	assert.True(t, SessionCookieAutoMode)
	assert.Equal(t, []string{"https://panel.example.com"}, SessionCookieTrustedURLs)
}

func TestInitSessionCookieSettingsRejectsUnknownSecureValue(t *testing.T) {
	t.Setenv("SESSION_COOKIE_SECURE", "maybe")
	t.Setenv("SESSION_COOKIE_TRUSTED_URL", "")

	require.Error(t, InitSessionCookieSettings())
}

func TestRequestSchemeUsesTLSWhenPresent(t *testing.T) {
	previousPrefixes := TrustedProxyCIDRs
	TrustedProxyCIDRs = nil
	t.Cleanup(func() { TrustedProxyCIDRs = previousPrefixes })

	request := httptest.NewRequest(http.MethodPost, "https://panel.example.com/api/user/auth/refresh", nil)
	assert.Equal(t, "https", RequestScheme(request))
}

func TestRequestSchemeIgnoresForwardedProtoFromUntrustedClient(t *testing.T) {
	previousPrefixes := TrustedProxyCIDRs
	TrustedProxyCIDRs = nil
	t.Cleanup(func() { TrustedProxyCIDRs = previousPrefixes })

	request := httptest.NewRequest(http.MethodPost, "http://panel.example.com/api/user/auth/refresh", nil)
	request.RemoteAddr = "203.0.113.10:44444"
	request.Header.Set("X-Forwarded-Proto", "https")

	// A client cannot claim https for itself: without a trusted proxy in
	// front, the forwarded header is ignored.
	assert.Equal(t, "http", RequestScheme(request))
}

func TestRequestSchemeAcceptsForwardedProtoFromTrustedProxy(t *testing.T) {
	previousPrefixes := TrustedProxyCIDRs
	prefixes, err := ResolveTrustedProxyPrefixes([]string{"10.0.0.0/8"})
	require.NoError(t, err)
	TrustedProxyCIDRs = prefixes
	t.Cleanup(func() { TrustedProxyCIDRs = previousPrefixes })

	request := httptest.NewRequest(http.MethodPost, "http://panel.example.com/api/user/auth/refresh", nil)
	request.RemoteAddr = "10.0.0.5:44444"
	request.Header.Set("X-Forwarded-Proto", "https")

	assert.Equal(t, "https", RequestScheme(request))
}

func TestRequestSchemeIgnoresForwardedProtoFromUntrustedAddress(t *testing.T) {
	previousPrefixes := TrustedProxyCIDRs
	prefixes, err := ResolveTrustedProxyPrefixes([]string{"10.0.0.0/8"})
	require.NoError(t, err)
	TrustedProxyCIDRs = prefixes
	t.Cleanup(func() { TrustedProxyCIDRs = previousPrefixes })

	request := httptest.NewRequest(http.MethodPost, "http://panel.example.com/api/user/auth/refresh", nil)
	request.RemoteAddr = "203.0.113.10:44444"
	request.Header.Set("X-Forwarded-Proto", "https")

	assert.Equal(t, "http", RequestScheme(request))
}

func TestResolveTrustedProxyPrefixesAcceptsAddressesAndCIDRs(t *testing.T) {
	prefixes, err := ResolveTrustedProxyPrefixes([]string{"10.0.0.0/8", "127.0.0.1", "::1"})
	require.NoError(t, err)
	require.Len(t, prefixes, 3)
	assert.True(t, prefixes[0].Contains(netipMustParse("10.1.2.3")))
	assert.True(t, prefixes[1].Contains(netipMustParse("127.0.0.1")))
	assert.True(t, prefixes[2].Contains(netipMustParse("::1")))
}

func TestResolveTrustedProxyPrefixesRejectsGarbage(t *testing.T) {
	_, err := ResolveTrustedProxyPrefixes([]string{"not-an-address"})
	require.Error(t, err)
}

func TestIsSecureRequestFollowsRequestScheme(t *testing.T) {
	previousPrefixes := TrustedProxyCIDRs
	prefixes, err := ResolveTrustedProxyPrefixes([]string{"10.0.0.0/8"})
	require.NoError(t, err)
	TrustedProxyCIDRs = prefixes
	t.Cleanup(func() { TrustedProxyCIDRs = previousPrefixes })

	request := httptest.NewRequest(http.MethodPost, "http://panel.example.com/api/user/auth/refresh", nil)
	request.RemoteAddr = "10.0.0.5:44444"
	request.Header.Set("X-Forwarded-Proto", "https")
	assert.True(t, IsSecureRequest(request))

	plain := httptest.NewRequest(http.MethodPost, "http://panel.example.com/api/user/auth/refresh", nil)
	plain.RemoteAddr = "203.0.113.10:44444"
	plain.Header.Set("X-Forwarded-Proto", "https")
	assert.False(t, IsSecureRequest(plain))
}

// netipMustParse is a test helper that keeps the address literals readable.
func netipMustParse(address string) netip.Addr {
	parsed, err := netip.ParseAddr(address)
	if err != nil {
		panic(err)
	}
	return parsed
}
