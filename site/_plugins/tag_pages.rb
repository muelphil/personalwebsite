# Creates /blog/<Tag>/ for every tag used in a post.
class TagPages < Jekyll::Generator
  safe true

  def generate(site)
    site.tags.each_key do |tag|
      page = Jekyll::PageWithoutAFile.new(site, site.source, "blog/#{tag.tr(' ', '_')}", "index.html")
      page.data.merge!("layout" => "blog", "tag" => tag, "title" => "Blog - #{tag}")
      site.pages << page
    end
  end
end
