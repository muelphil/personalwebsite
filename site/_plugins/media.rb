# Filters for the images that scripts/media.mjs generates.
#
#   {{ "Oskam/title_image" | media_url: 640 }}             one AVIF size
#   {{ "Oskam/title_image" | media_srcset: "320,640" }}    srcset with those sizes
#   {{ "Oskam/timer" | media_file: ".webm" }}              any other generated file
module MediaFilters
  def media_file(path, suffix)
    relative_url("#{@context.registers[:site].config['media_path']}/#{path}#{suffix}")
  end

  def media_url(path, width)
    media_file(path, "-#{width}w.avif")
  end

  def media_srcset(path, widths)
    widths.split(",").map { |w| "#{media_url(path, w.strip)} #{w.strip}w" }.join(", ")
  end
end

Liquid::Template.register_filter(MediaFilters)
