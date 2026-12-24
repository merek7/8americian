extends SceneTree
## Compare les cas de essais/regles.mjs aux règles du vrai jeu. CAS=<chemin du json>
func _initialize() -> void:
	var cas = JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("CAS")))
	var ecarts := 0
	for c in cas:
		var e := GameState.new()
		var j := Player.new()
		e.players.append(j)
		e.discard.push(_carte(c.ref))
		e.required_suit = int(c.ens)
		if c.feu != null:
			e.active_fire = GameState.FireSanction.new()
			e.active_fire.source_card = _carte(c.feu)
		for x in c.main:
			j.hand.append(_carte(x))
		var ok := []
		var pts := []
		for x in j.hand:
			ok.append(RuleValidator.is_legal_move(x, e))
			pts.append(float(x.points))
		var d := AIMedium.decide(j, e)
		var choix = null if d.action == "draw" else float(j.hand.find(d.card))
		var stop := not RuleValidator.carte_stop_pair(j, e).is_empty()
		if ok != c.ok or pts != c.points or choix != c.choix or int(d.get("chosen_suit", -1)) != int(c.couleur) or stop != c.stop:
			ecarts += 1
			if ecarts < 6:
				print("ECART ", c, " ", ok, " ", choix, " ", d, " ", stop)
	print("CAS COMPARES : %d, ECARTS : %d" % [cas.size(), ecarts])
	quit()


func _carte(x: Array) -> Card:
	return Card.create(int(x[0]), int(x[1]) as Card.Suit)
