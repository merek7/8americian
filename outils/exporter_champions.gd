extends SceneTree
## Les champions habillés comme dans la campagne, avec squelette et gestes, pour le site.
## À copier dans game/tests/, puis : bash scripts/godot.sh fen expo tests/exporter_champions.gd
## Les .glb et champions.json produits vont dans website/src/brut/, puis node outils/modeles.mjs
const QUI := {"lome_1": "ayite", "lome_boss": "efoua", "kpalime_boss": "kossi", "atakpame_boss": "napo", "sokode_boss": "rahima", "kara_boss": "essowe", "dapaong_boss": "huitieme"}
const GESTES := ["idle", "table", "table-joie", "table-rage", "table-poser", "table-non", "table-reflechir", "victoire"]
func _initialize() -> void:
	await process_frame
	var sortie := {}
	for ch in root.get_node("Campaign").chapters():
		for d in ch["duels"]:
			if not QUI.has(d["id"]): continue
			var v: Array = CharacterSkin.visage(d)
			var pl: Node3D = load(CharacterSkin.model_path(v[0])).instantiate()
			root.add_child(pl)
			CharacterSkin.apply_look(pl, v[0], v[1])
			await process_frame
			await process_frame
			var m: ShaderMaterial = CharacterSkin.matiere(CharacterSkin.decode(v[1], v[0]))
			var couleurs := []
			for c in m.get_shader_parameter("couleurs"): couleurs.append([snappedf(c.x, 0.001), snappedf(c.y, 0.001), snappedf(c.z, 0.001)])
			sortie[QUI[d["id"]]] = {"nom": d["opponent"], "couleurs": couleurs}
			print("== ", QUI[d["id"]])
			for mi: MeshInstance3D in pl.find_children("*", "MeshInstance3D", true, false):
				var habit: bool = not mi.find_parent("*BoneAttachment3D*") is BoneAttachment3D and not mi.get_parent().get_parent() is BoneAttachment3D and not mi.get_parent() is BoneAttachment3D
				print("  ", pl.get_path_to(mi), " vis=", mi.visible, " habit=", habit, " mesh=", mi.mesh, " peau=", mi.skin != null)
				if not mi.is_visible_in_tree() or mi.mesh == null:
					mi.get_parent().remove_child(mi)
					continue
				var a := ArrayMesh.new()
				for s in mi.mesh.get_surface_count():
					var base = mi.get_active_material(s)
					var t := mi.mesh.surface_get_arrays(s)
					a.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, t)
					var mat := StandardMaterial3D.new()
					mat.vertex_color_use_as_albedo = true
					mat.resource_name = "habitant" if habit else "parure"
					if not habit:
						if base is StandardMaterial3D: mat.albedo_color = base.albedo_color
						if base is ShaderMaterial: print("     ", base.shader.resource_path, " ", base.shader.get_shader_uniform_list().map(func(u): return [u["name"], base.get_shader_parameter(u["name"])]))
						print("     parure ", base, " couleurs=", t[Mesh.ARRAY_COLOR] != null and t[Mesh.ARRAY_COLOR].size() > 0)
					a.surface_set_material(s, mat)
				mi.mesh = a
				mi.material_override = null
				for s in a.get_surface_count(): mi.set_surface_override_material(s, null)
			var ap: AnimationPlayer = pl.find_child("AnimationPlayer", true, false)
			for lib in ap.get_animation_library_list():
				var l := ap.get_animation_library(lib).duplicate(true)
				for n in l.get_animation_list():
					if not n in GESTES: l.remove_animation(n)
				ap.remove_animation_library(lib)
				ap.add_animation_library(lib, l)
			var vis := Visage.de(pl)
			if vis: vis.get_parent().remove_child(vis)
			pl.name = QUI[d["id"]]
			var g := GLTFDocument.new()
			var st := GLTFState.new()
			print("  -> ", g.append_from_scene(pl, st), " ", g.write_to_filesystem(st, "user://%s.glb" % QUI[d["id"]]))
			pl.queue_free()
	var f := FileAccess.open("user://champions.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(sortie))
	f.close()
	quit()
