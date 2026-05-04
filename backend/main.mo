import OrderedMap "mo:base/OrderedMap";
import Text "mo:base/Text";
import Iter "mo:base/Iter";

actor {
  transient let textMap = OrderedMap.Make<Text>(Text.compare);

  var settings : OrderedMap.Map<Text, Text> = textMap.empty();

  public func getSettings() : async [(Text, Text)] {
    Iter.toArray(textMap.entries(settings));
  };
};
