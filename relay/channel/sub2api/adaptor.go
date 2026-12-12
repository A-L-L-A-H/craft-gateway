package sub2api

import (
	"github.com/A-L-L-A-H/craft-gateway/relay/channel/craftgateway"
)

type Adaptor struct {
	craftgateway.Adaptor
}

func (a *Adaptor) GetModelList() []string {
	return ModelList
}

func (a *Adaptor) GetChannelName() string {
	return ChannelName
}
