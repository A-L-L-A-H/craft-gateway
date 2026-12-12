package relay

import (
	"fmt"
	"io"
	"net/http"

	"github.com/A-L-L-A-H/craft-gateway/common"
	"github.com/A-L-L-A-H/craft-gateway/logger"
	relaycommon "github.com/A-L-L-A-H/craft-gateway/relay/common"
	"github.com/A-L-L-A-H/craft-gateway/relay/helper"
	"github.com/A-L-L-A-H/craft-gateway/relay/requestplugin"
	"github.com/A-L-L-A-H/craft-gateway/relaykit/dto"
	"github.com/A-L-L-A-H/craft-gateway/relaykit/types"
	"github.com/A-L-L-A-H/craft-gateway/service"
	"github.com/A-L-L-A-H/craft-gateway/setting/model_setting"

	"github.com/gin-gonic/gin"
)

func RerankHelper(c *gin.Context, info *relaycommon.RelayInfo) (craftGatewayError *types.CraftGatewayError) {
	info.InitChannelMeta(c)

	rerankReq, ok := info.Request.(*dto.RerankRequest)
	if !ok {
		return types.NewErrorWithStatusCode(fmt.Errorf("invalid request type, expected dto.RerankRequest, got %T", info.Request), types.ErrorCodeInvalidRequest, http.StatusBadRequest, types.ErrOptionWithSkipRetry())
	}

	request, err := common.DeepCopy(rerankReq)
	if err != nil {
		return types.NewError(fmt.Errorf("failed to copy request to ImageRequest: %w", err), types.ErrorCodeInvalidRequest, types.ErrOptionWithSkipRetry())
	}

	err = helper.ModelMappedHelper(c, info, request)
	if err != nil {
		return types.NewError(err, types.ErrorCodeChannelModelMappedError, types.ErrOptionWithSkipRetry())
	}

	adaptor := GetAdaptor(info.ApiType)
	if adaptor == nil {
		return types.NewError(fmt.Errorf("invalid api type: %d", info.ApiType), types.ErrorCodeInvalidApiType, types.ErrOptionWithSkipRetry())
	}
	adaptor.Init(info)

	var requestBody io.Reader
	if model_setting.GetGlobalSettings().PassThroughRequestEnabled || info.ChannelSetting.PassThroughBodyEnabled {
		storage, err := common.GetBodyStorage(c)
		if err != nil {
			return types.NewErrorWithStatusCode(err, types.ErrorCodeReadRequestBodyFailed, http.StatusBadRequest, types.ErrOptionWithSkipRetry())
		}
		if craftGatewayError = requestplugin.PassThrough(c, info, storage); craftGatewayError != nil {
			return craftGatewayError
		}
		requestBody = common.NewReplayableBodyReader(storage)
	} else {
		convertedRequest, err := adaptor.ConvertRerankRequest(c, info.RelayMode, *request)
		if err != nil {
			return types.NewError(err, types.ErrorCodeConvertRequestFailed, types.ErrOptionWithSkipRetry())
		}
		relaycommon.AppendRequestConversionFromRequest(info, convertedRequest)
		jsonData, err := common.Marshal(convertedRequest)
		if err != nil {
			return types.NewError(err, types.ErrorCodeConvertRequestFailed, types.ErrOptionWithSkipRetry())
		}

		if jsonData, craftGatewayError = requestplugin.Outbound(c, info, jsonData); craftGatewayError != nil {
			return craftGatewayError
		}
		// apply param override
		if len(info.ParamOverride) > 0 {
			jsonData, err = relaycommon.ApplyParamOverrideWithRelayInfo(jsonData, info)
			if err != nil {
				return craftGatewayErrorFromParamOverride(err)
			}
		}
		if craftGatewayError = requestplugin.Egress(c, info, jsonData); craftGatewayError != nil {
			return craftGatewayError
		}

		logger.LogDebug(c, "Rerank request body: %s", jsonData)
		body, closer, err := relaycommon.NewOutboundJSONBody(jsonData)
		if err != nil {
			return types.NewError(err, types.ErrorCodeConvertRequestFailed, types.ErrOptionWithSkipRetry())
		}
		defer closer.Close()
		jsonData = nil
		requestBody = body
	}

	resp, err := adaptor.DoRequest(c, info, requestBody)
	if err != nil {
		return types.NewOpenAIError(err, types.ErrorCodeDoRequestFailed, http.StatusInternalServerError)
	}

	statusCodeMappingStr := c.GetString("status_code_mapping")
	var httpResp *http.Response
	if resp != nil {
		httpResp = resp.(*http.Response)
		if httpResp.StatusCode != http.StatusOK {
			craftGatewayError = service.RelayErrorHandler(c.Request.Context(), httpResp, false)
			// reset status code 重置状态码
			service.ResetStatusCode(craftGatewayError, statusCodeMappingStr)
			return craftGatewayError
		}
	}

	usage, craftGatewayError := adaptor.DoResponse(c, httpResp, info)
	if craftGatewayError != nil {
		// reset status code 重置状态码
		service.ResetStatusCode(craftGatewayError, statusCodeMappingStr)
		return craftGatewayError
	}
	service.PostTextConsumeQuota(c, info, usage.(*dto.Usage), nil)
	return nil
}
